import { generateText } from "../../mern/llm.service.js";
import { buildReviewerSystemPrompt, buildSubmissionPrompt } from "./prompt.js";

// The model only suggests text. Approving, and every status change, is application code.
export function draftReview(llm, rubric, submission) {
  return generateText(llm, [
    { role: "system", content: buildReviewerSystemPrompt(rubric) },
    { role: "user", content: buildSubmissionPrompt(submission) },
  ]);
}
