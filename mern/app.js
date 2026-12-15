// One Express app for the Week 2 and Week 3 APIs. Every feature keeps its own folder and router.
import cors from "cors";
import express from "express";
import { createStudyPlanRouter } from "../week-2/01-study-plan/routes.js";
import { createInterviewRouter } from "../week-2/02-interview-prep/routes.js";
import { createProjectReviewRouter } from "../week-2/03-project-review/routes.js";
import { createTutorRouter } from "../week-3/01-memory-tutor/routes.js";
import { createPersistentChatRouter } from "../week-3/03-persistent-history/routes.js";
import { addErrorHandlers } from "./http.js";

// `llm` is a LangChain chat model, or a test double with the same invoke() method.
export function createApp({ llm }) {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
  app.use(express.json({ limit: "200kb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  app.use("/api", createStudyPlanRouter({ llm })); //        week 2 / 01: /goals, /plans
  app.use("/api", createInterviewRouter({ llm })); //        week 2 / 02: /profiles, /practice
  app.use("/api", createProjectReviewRouter({ llm })); //    week 2 / 03: /rubrics, /submissions, /reviews
  app.use("/api", createTutorRouter({ llm })); //            week 3 / 01: /tutor (Map memory)
  app.use("/api", createPersistentChatRouter({ llm })); //   week 3 / 03: /ai/chat, /conversations (MongoDB)

  return addErrorHandlers(app);
}
