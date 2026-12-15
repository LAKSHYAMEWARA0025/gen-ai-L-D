import { badRequest, conflict, notFound, optionalText, requireObjectId, requireText } from "../../mern/http.js";
import { Review, Rubric, Submission } from "./models.js";
import { draftReview } from "./review.service.js";

function requireCriteria(criteria) {
  if (!Array.isArray(criteria) || criteria.length === 0 || criteria.length > 12) {
    throw badRequest("criteria must be an array of 1 to 12 items, each with a name and a description");
  }
  return criteria.map((criterion) => ({
    name: requireText(criterion?.name, "each criterion name", 100),
    description: requireText(criterion?.description, "each criterion description", 1000),
  }));
}

async function findSubmission(id) {
  const submission = await Submission.findById(requireObjectId(id, "id"));
  if (!submission) throw notFound("Submission not found");
  return submission;
}

export function createReviewController({ llm }) {
  return {
    async createRubric(req, res) {
      const { title, criteria, assignmentInstructions } = req.body ?? {};
      const rubric = await Rubric.create({
        title: requireText(title, "title", 150),
        assignmentInstructions: requireText(assignmentInstructions, "assignmentInstructions", 5000),
        criteria: requireCriteria(criteria),
      });
      res.status(201).json(rubric);
    },

    async listRubrics(req, res) {
      res.json(await Rubric.find().sort({ createdAt: -1 }));
    },

    async createSubmission(req, res) {
      const { rubricId, projectName, summary, codeExcerpt } = req.body ?? {};
      const fields = {
        rubricId: requireObjectId(rubricId, "rubricId"),
        projectName: requireText(projectName, "projectName", 150),
        summary: requireText(summary, "summary", 5000),
        codeExcerpt: optionalText(codeExcerpt, "codeExcerpt", 20000),
      };
      if (!(await Rubric.exists({ _id: rubricId }))) throw notFound("Rubric not found");
      res.status(201).json(await Submission.create(fields)); // status always starts as "pending"
    },

    async listSubmissions(req, res) {
      res.json(await Submission.find().populate("rubricId", "title").sort({ createdAt: -1 }));
    },

    // POST /api/submissions/:id/reviews - a new AI draft. Never approves, never overwrites.
    async generateReview(req, res) {
      const submission = await findSubmission(req.params.id);
      const rubric = await Rubric.findById(submission.rubricId);
      if (!rubric) throw notFound("The rubric for this submission no longer exists");

      const draftFeedback = await draftReview(llm, rubric, submission);
      res.status(201).json(await Review.create({ submissionId: submission._id, draftFeedback }));
    },

    // GET /api/submissions/:id/reviews
    async listReviews(req, res) {
      const submission = await findSubmission(req.params.id);
      res.json(await Review.find({ submissionId: submission._id }).sort({ createdAt: -1 }));
    },

    // PATCH /api/reviews/:id/approve - the instructor's explicit action.
    async approveReview(req, res) {
      requireObjectId(req.params.id, "id");
      const finalFeedback = requireText(req.body?.finalFeedback, "finalFeedback", 20000);

      // The status condition makes "approve once" atomic: of two simultaneous requests only one matches.
      const review = await Review.findOneAndUpdate(
        { _id: req.params.id, status: "draft" },
        { finalFeedback, status: "approved", approvedAt: new Date() },
        { returnDocument: "after" },
      );
      if (!review) {
        if (await Review.exists({ _id: req.params.id })) throw conflict("This review has already been approved");
        throw notFound("Review not found");
      }
      await Submission.updateOne({ _id: review.submissionId }, { status: "reviewed" });
      res.json(review);
    },
  };
}
