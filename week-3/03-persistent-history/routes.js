// Week 3, Assignment 03 - Persistent AI Conversation History (MongoDB instead of a Map)
import { Router } from "express";
import { notFound } from "../../mern/http.js";
import { createChatHandler, requireConversationId } from "../01-memory-tutor/controller.js";
import { TUTOR_SYSTEM_PROMPT } from "../01-memory-tutor/prompt.js";
import { getConversationMessages, listConversations, mongoHistoryStore } from "./history.service.js";

export function createPersistentChatRouter({ llm }) {
  const router = Router();

  // Same request and response as /api/tutor/chat; only the store behind it changed.
  router.post(
    "/ai/chat",
    createChatHandler({ llm, store: mongoHistoryStore, systemPrompt: TUTOR_SYSTEM_PROMPT, label: "mongo" }),
  );

  // Plain database reads. No model call.
  router.get("/conversations", async (req, res) => {
    res.json(await listConversations());
  });

  router.get("/conversations/:id/messages", async (req, res) => {
    const conversationId = requireConversationId(req.params.id);
    const messages = await getConversationMessages(conversationId);
    if (!messages) throw notFound("Conversation not found");
    res.json({ conversationId, messages });
  });

  return router;
}
