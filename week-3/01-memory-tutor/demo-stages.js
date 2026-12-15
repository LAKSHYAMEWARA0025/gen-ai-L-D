// Runs the same two-chat script through all three memory stages against the real model and prints
// exactly what the model was sent each time.   Run: npm run w3:stages
// The conversation is synthetic. No credentials are printed.
import "../../shared/config.js";
import { createChatModel } from "../../shared/llm.js";
import { runChatTurn } from "./chat.service.js";
import { createMemoryStore } from "./memory.service.js";
import { TUTOR_SYSTEM_PROMPT } from "./prompt.js";
import { createSharedArrayStore, createStatelessStore } from "./stages.js";

process.env.TRACE_MODEL_INPUT = "1";
const llm = createChatModel();

const SCRIPT = [
  ["chat-a", "My preferred language is JavaScript."],
  ["chat-b", "My preferred language is Python."],
  ["chat-a", "Which language do I prefer? Answer in one short sentence."],
  ["chat-b", "Which language do I prefer? Answer in one short sentence."],
];

const STAGES = [
  ["STAGE 1 - stateless (system + current prompt only)", createStatelessStore()],
  ["STAGE 2 - one shared array (history leaks between chats)", createSharedArrayStore()],
  ["STAGE 3 - Map keyed by conversation ID (isolated history)", createMemoryStore()],
];

for (const [name, store] of STAGES) {
  console.log(`\n================ ${name} ================`);
  for (const [conversationId, prompt] of SCRIPT) {
    const answer = await runChatTurn({ llm, store, systemPrompt: TUTOR_SYSTEM_PROMPT, conversationId, prompt, label: "demo" });
    console.log(`  -> ${conversationId} answer: ${answer.replace(/\s+/g, " ").slice(0, 140)}\n`);
  }
}
