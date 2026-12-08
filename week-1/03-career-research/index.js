// Assignment 03 - AI Career Research Assistant (LangChain createAgent + Tavily Search)
// Run: npm run a3   ->   POST http://localhost:3003/career/analyze
import { TavilySearch } from "@langchain/tavily";
import { createAgent } from "langchain";
import { requireEnv } from "../../shared/config.js";
import { start } from "../../shared/http.js";
import { createChatModel } from "../../shared/llm.js";
import { CAREER_SYSTEM_PROMPT, createApp } from "./app.js";

// Model, search tool and agent are created once and reused across requests.
const searchTool = new TavilySearch({
  tavilyApiKey: requireEnv("TAVILY_API_KEY"),
  maxResults: 5,
  topic: "general",
  searchDepth: "basic",
});

const agent = createAgent({
  model: createChatModel(),
  tools: [searchTool],
  systemPrompt: CAREER_SYSTEM_PROMPT,
});

start(createApp({ agent }), "Career research assistant", 3003);
