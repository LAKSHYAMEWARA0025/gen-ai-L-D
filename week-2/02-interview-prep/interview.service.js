// AI services for the interview workspace. Each call is stateless: the saved profile and the
// question are passed explicitly every time. Saving a review is storage, not conversation memory.
import { generateText } from "../../mern/llm.service.js";
import {
  INTERVIEWER_SYSTEM_PROMPT,
  buildEvaluationPrompt,
  buildEvaluatorSystemPrompt,
  buildQuestionPrompt,
} from "./prompts.js";

export function generateQuestions(llm, profile, questionCount) {
  return generateText(llm, [
    { role: "system", content: INTERVIEWER_SYSTEM_PROMPT },
    { role: "user", content: buildQuestionPrompt(profile, questionCount) },
  ]);
}

export function evaluateAnswer(llm, profile, { question, answer, rubric }) {
  return generateText(llm, [
    { role: "system", content: buildEvaluatorSystemPrompt(rubric) },
    { role: "user", content: buildEvaluationPrompt(profile, question, answer) },
  ]);
}
