// Assignment 04 - AI University Helpdesk Agent (one custom tool, no web search)
// Run: npm run a4   ->   POST http://localhost:3004/helpdesk/chat
import { createAgent } from "langchain";
import { createPromptApp, start } from "../../shared/http.js";
import { createChatModel } from "../../shared/llm.js";
import { HELPDESK_SYSTEM_PROMPT, universityInformationTool } from "./tools.js";

const agent = createAgent({
  model: createChatModel(),
  tools: [universityInformationTool],
  systemPrompt: HELPDESK_SYSTEM_PROMPT,
});

start(createPromptApp("/helpdesk/chat", agent), "University helpdesk", 3004);
