// Week 2, Assignment 03 - AI Project Submission Review Dashboard
import { Router } from "express";
import { createReviewController } from "./controller.js";

export function createProjectReviewRouter({ llm }) {
  const c = createReviewController({ llm });
  const router = Router();

  router.route("/rubrics").get(c.listRubrics).post(c.createRubric);
  router.route("/submissions").get(c.listSubmissions).post(c.createSubmission);
  router.route("/submissions/:id/reviews").get(c.listReviews).post(c.generateReview);
  router.patch("/reviews/:id/approve", c.approveReview);

  return router;
}
