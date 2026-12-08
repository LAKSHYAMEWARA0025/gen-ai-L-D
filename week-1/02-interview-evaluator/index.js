// Assignment 02 - AI Interview Feedback System (LangChain llm.invoke, no agent)
// Run: npm run a2   ->   POST http://localhost:3002/interview/evaluate
import { start } from "../../shared/http.js";
import { createChatModel } from "../../shared/llm.js";
import { createApp } from "./app.js";

const llm = createChatModel({ temperature: 0.1 }); // low temperature for steadier grading

start(createApp({ llm }), "Interview evaluator", 3002);
