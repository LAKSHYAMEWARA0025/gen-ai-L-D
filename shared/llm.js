// One reusable LangChain chat model for assignments 02-06.
import { ChatGoogle } from "@langchain/google";
import { geminiModel, requireEnv } from "./config.js";

export function createChatModel({ temperature = 0.2 } = {}) {
  return new ChatGoogle({
    model: geminiModel(),
    apiKey: requireEnv("GEMINI_API_KEY"),
    temperature,
  });
}
