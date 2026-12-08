// Assignment 05 - AI Smart Expense Assistant (four custom tools + add_expense bonus)
// Run: npm run a5   ->   POST http://localhost:3005/expenses/chat
import { createAgent } from "langchain";
import { start } from "../../shared/http.js";
import { createChatModel } from "../../shared/llm.js";
import { createApp } from "./app.js";
import { EXPENSE_SYSTEM_PROMPT, createExpenseTools } from "./tools.js";

const agent = createAgent({
  model: createChatModel(),
  tools: createExpenseTools(),
  systemPrompt: EXPENSE_SYSTEM_PROMPT,
});

start(createApp({ agent }), "Expense assistant", 3005);
