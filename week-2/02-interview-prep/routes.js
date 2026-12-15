// Week 2, Assignment 02 - AI Interview Preparation Workspace
import { Router } from "express";
import { createInterviewController } from "./controller.js";

export function createInterviewRouter({ llm }) {
  const c = createInterviewController({ llm });
  const router = Router();

  router.route("/profiles").get(c.listProfiles).post(c.createProfile);
  router.get("/profiles/:id/reviews", c.listReviews);
  router.get("/profiles/:id/practice-sets", c.listPracticeSets);
  router.post("/practice/generate", c.generatePractice);
  router.post("/practice/review", c.reviewAnswer);

  return router;
}
