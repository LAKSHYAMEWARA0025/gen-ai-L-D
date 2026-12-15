import { badRequest, requireText } from "../../mern/http.js";
import { runChatTurn } from "./chat.service.js";

export const PROMPT_LIMIT = 4000;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

export function requireConversationId(value) {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    throw badRequest("conversationId must be 1-100 letters, digits, hyphens or underscores");
  }
  return value;
}

// POST handler shared by the Map-backed tutor (Assignment 01) and the MongoDB-backed chat (Assignment 03).
export function createChatHandler({ llm, store, systemPrompt, label }) {
  return async function chat(req, res) {
    const conversationId = requireConversationId(req.body?.conversationId);
    const prompt = requireText(req.body?.prompt, "prompt", PROMPT_LIMIT);

    const response = await runChatTurn({ llm, store, systemPrompt, conversationId, prompt, label });
    res.json({ conversationId, response });
  };
}

// DELETE /api/tutor/conversations/:id - clears one in-memory conversation. Idempotent: always 204.
export function createClearHandler({ store }) {
  return function clearConversation(req, res) {
    store.clear(requireConversationId(req.params.id));
    res.status(204).end();
  };
}
