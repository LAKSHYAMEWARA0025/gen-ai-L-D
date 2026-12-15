import { randomUUID } from "node:crypto";
import { badRequest, conflict, notFound, requireObjectId, requireText } from "../../mern/http.js";
import { planWindow } from "./dates.js";
import { PLAN_TEXT_LIMIT, StudyGoal, StudyPlan } from "./models.js";
import { generateStudyPlan } from "./planner.service.js";

const GOAL_FIELDS = ["subject", "topics", "deadline", "hoursPerDay", "proficiency", "status"];
const pick = (body) => Object.fromEntries(GOAL_FIELDS.filter((f) => body?.[f] !== undefined).map((f) => [f, body[f]]));

async function findGoal(goalId) {
  const goal = await StudyGoal.findById(requireObjectId(goalId, "goalId"));
  if (!goal) throw notFound("Study goal not found");
  return goal;
}

export function createStudyPlanController({ llm }) {
  return {
    // ---- goals (the minimum of StudyPilot's goal CRUD that the plan flow needs) ----
    async listGoals(req, res) {
      res.json(await StudyGoal.find().sort({ createdAt: -1 }));
    },
    async createGoal(req, res) {
      res.status(201).json(await StudyGoal.create(pick(req.body)));
    },
    async updateGoal(req, res) {
      const goal = await StudyGoal.findById(requireObjectId(req.params.id, "id"));
      if (!goal) throw notFound("Study goal not found");
      goal.set(pick(req.body));
      res.json(await goal.save()); // save() bumps updatedAt, which invalidates older previews
    },

    // ---- plans ----
    async listPlans(req, res) {
      res.json(await StudyPlan.find().populate("goalId", "subject").sort({ createdAt: -1 }));
    },
    async deletePlan(req, res) {
      const plan = await StudyPlan.findByIdAndDelete(requireObjectId(req.params.id, "id"));
      if (!plan) throw notFound("Plan not found");
      res.status(204).end();
    },

    // POST /api/plans/preview - generate, return, save nothing.
    async previewPlan(req, res) {
      const goal = await findGoal(req.body?.goalId); // hours and deadline come from MongoDB, not the client
      const window = planWindow(goal); // 400 before any model call
      const generatedPlan = await generateStudyPlan(llm, goal, window);
      res.json({
        goalId: goal.id,
        days: window.days,
        availableHours: window.availableHours,
        goalVersion: goal.updatedAt.toISOString(),
        generatedPlan,
        previewId: randomUUID(),
      });
    },

    // POST /api/plans/confirm - save the text the student approved. No model call.
    async confirmPlan(req, res) {
      const { goalId, goalVersion, generatedPlan, previewId } = req.body ?? {};
      requireObjectId(goalId, "goalId");
      if (typeof goalVersion !== "string" || Number.isNaN(Date.parse(goalVersion))) {
        throw badRequest("goalVersion must be the ISO date string returned by the preview");
      }
      const planText = requireText(generatedPlan, "generatedPlan", PLAN_TEXT_LIMIT);
      if (previewId !== undefined) requireText(previewId, "previewId", 100);

      const goal = await findGoal(goalId);
      planWindow(goal); // the deadline may have passed since the preview
      if (new Date(goalVersion).getTime() !== goal.updatedAt.getTime()) {
        throw conflict("The goal changed after this preview was generated. Generate a new preview.");
      }

      // Bonus: the same preview confirmed twice returns the plan saved the first time.
      if (previewId) {
        const existing = await StudyPlan.findOne({ previewId });
        if (existing) return res.status(200).json(existing);
      }

      try {
        const plan = await StudyPlan.create({
          goalId: goal._id,
          title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
          generatedPlan: planText,
          source: "ai",
          tasks: [],
          ...(previewId ? { previewId } : {}),
        });
        return res.status(201).json(plan);
      } catch (error) {
        // Two confirmations racing: the unique index lets one in; the other gets that plan back.
        if (error?.code === 11000 && previewId) {
          return res.status(200).json(await StudyPlan.findOne({ previewId }));
        }
        throw error;
      }
    },
  };
}
