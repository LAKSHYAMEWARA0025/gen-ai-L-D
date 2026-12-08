import { addErrorHandlers, contentToText, createJsonApp, isNonEmptyString, respondWithAi } from "../../shared/http.js";
import { EVALUATOR_INSTRUCTIONS, buildEvaluationInput } from "./prompt.js";

const REQUIRED_FIELDS = ["topic", "difficulty", "question", "candidateAnswer"];

export function validateEvaluationRequest(body) {
  for (const field of REQUIRED_FIELDS) {
    if (!isNonEmptyString(body?.[field])) return `${field} must be a non-empty string`;
  }
  // Bonus: referenceAnswer is optional, but if present it must be usable.
  if (body.referenceAnswer !== undefined && !isNonEmptyString(body.referenceAnswer)) {
    return "referenceAnswer, when provided, must be a non-empty string";
  }
  return null;
}

// `llm` is a LangChain chat model (anything with invoke(messages) -> AIMessage).
export function createApp({ llm }) {
  const app = createJsonApp();

  app.post("/interview/evaluate", async (req, res) => {
    const error = validateEvaluationRequest(req.body);
    if (error) return res.status(400).json({ error });

    const fields = Object.fromEntries(
      [...REQUIRED_FIELDS, "referenceAnswer"]
        .filter((field) => req.body[field] !== undefined)
        .map((field) => [field, req.body[field].trim()]),
    );

    return respondWithAi(res, async () => {
      const aiMessage = await llm.invoke([
        { role: "system", content: EVALUATOR_INSTRUCTIONS },
        { role: "user", content: buildEvaluationInput(fields) },
      ]);
      return contentToText(aiMessage?.content);
    });
  });

  return addErrorHandlers(app);
}
