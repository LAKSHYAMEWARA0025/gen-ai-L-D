// Assignment 06 - AI Shopping Advisor (three custom tools + bundle bonus + Tavily web search)
// Run: npm run a6   ->   POST http://localhost:3006/shopping/chat
import { TavilySearch } from "@langchain/tavily";
import { createAgent } from "langchain";
import { requireEnv } from "../../shared/config.js";
import { createPromptApp, start } from "../../shared/http.js";
import { createChatModel } from "../../shared/llm.js";
import { shoppingSystemPrompt, storeTools } from "./tools.js";

// External evidence only: Tavily knows nothing about our internal stock.
const webSearch = new TavilySearch({
  tavilyApiKey: requireEnv("TAVILY_API_KEY"),
  maxResults: 5,
  topic: "general",
  searchDepth: "basic",
});

const agent = createAgent({
  model: createChatModel(),
  tools: [...storeTools, webSearch],
  systemPrompt: shoppingSystemPrompt(webSearch.name),
});

start(createPromptApp("/shopping/chat", agent), "Shopping advisor", 3006);
