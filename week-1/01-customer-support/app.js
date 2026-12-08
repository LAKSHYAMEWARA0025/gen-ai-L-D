import { addErrorHandlers, createJsonApp, isNonEmptyString, respondWithAi } from "../../shared/http.js";
import { ALLOWED_TONES, buildSupportPrompt } from "./prompt.js";

// Returns an error message for an invalid body, or null when it is valid.
export function validateSupportRequest(body) {
  const { customerName, complaint, tone } = body ?? {};
  if (!isNonEmptyString(customerName)) return "customerName must be a non-empty string";
  if (!isNonEmptyString(complaint)) return "complaint must be a non-empty string";
  if (!isNonEmptyString(tone)) return "tone must be a non-empty string";
  if (!ALLOWED_TONES.includes(tone.trim().toLowerCase())) {
    return `tone must be one of: ${ALLOWED_TONES.join(", ")}`;
  }
  return null;
}

// `ai` is a GoogleGenAI client (or a test double with the same models.generateContent method).
export function createApp({ ai, model }) {
  const app = createJsonApp();

  app.post("/support/reply", async (req, res) => {
    const error = validateSupportRequest(req.body);
    if (error) return res.status(400).json({ error }); // never reaches the model

    const prompt = buildSupportPrompt({
      customerName: req.body.customerName.trim(),
      complaint: req.body.complaint.trim(),
      tone: req.body.tone.trim().toLowerCase(),
    });

    return respondWithAi(res, async () => {
      const result = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { temperature: 0.3 },
      });
      return result.text ?? "";
    });
  });

  return addErrorHandlers(app);
}
