// Assignment 01 - AI Customer Support Assistant (native Gemini SDK)
// Run: npm run a1   ->   POST http://localhost:3001/support/reply
import { GoogleGenAI } from "@google/genai";
import { geminiModel, requireEnv } from "../../shared/config.js";
import { start } from "../../shared/http.js";
import { createApp } from "./app.js";

// One client for the whole process, created outside the request handler.
const ai = new GoogleGenAI({ apiKey: requireEnv("GEMINI_API_KEY") });

start(createApp({ ai, model: geminiModel() }), "Customer support assistant", 3001);
