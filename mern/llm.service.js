// The one place every Week 2 / Week 3 feature calls the model.
import { contentToText } from "../shared/http.js";
import { ProviderError } from "./http.js";

/**
 * Sends role/content messages to a LangChain chat model and returns only the final text.
 * Any provider failure or empty answer becomes a ProviderError (HTTP 502), so callers can
 * rely on "this returned => there is non-empty text worth saving".
 */
export async function generateText(llm, messages) {
  let result;
  try {
    result = await llm.invoke(messages);
  } catch (error) {
    console.error("Model call failed:", error?.message);
    throw new ProviderError("AI service failed");
  }
  const text = contentToText(result?.content);
  if (!text) throw new ProviderError("AI service returned an empty answer");
  return text;
}
