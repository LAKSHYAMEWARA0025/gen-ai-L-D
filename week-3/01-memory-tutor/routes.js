// Week 3, Assignment 01 - Memory-Enabled Coding Tutor (history in a Map, lost on restart)
import { Router } from "express";
import { createChatHandler, createClearHandler } from "./controller.js";
import { createMemoryStore } from "./memory.service.js";
import { TUTOR_SYSTEM_PROMPT } from "./prompt.js";

export function createTutorRouter({ llm, store = createMemoryStore() }) {
  const router = Router();
  router.post("/tutor/chat", createChatHandler({ llm, store, systemPrompt: TUTOR_SYSTEM_PROMPT, label: "map" }));
  router.delete("/tutor/conversations/:id", createClearHandler({ store }));
  return router;
}
