// Week 2, Assignment 01 - Personalized AI Study Plan Generator (StudyPilot extension)
import { Router } from "express";
import { createStudyPlanController } from "./controller.js";

export function createStudyPlanRouter({ llm }) {
  const c = createStudyPlanController({ llm });
  const router = Router();

  router.route("/goals").get(c.listGoals).post(c.createGoal);
  router.patch("/goals/:id", c.updateGoal);

  router.post("/plans/preview", c.previewPlan);
  router.post("/plans/confirm", c.confirmPlan);
  router.get("/plans", c.listPlans);
  router.delete("/plans/:id", c.deletePlan);

  return router;
}
