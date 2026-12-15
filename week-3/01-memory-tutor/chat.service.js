// One conversation turn, independent of where history is kept (stateless, array, Map or MongoDB).
import { generateText } from "../../mern/llm.service.js";

const preview = (content) => {
  const oneLine = content.replace(/\s+/g, " ");
  return oneLine.length > 60 ? `${oneLine.slice(0, 57)}...` : oneLine;
};

// Prints what the model is about to receive. Off unless TRACE_MODEL_INPUT=1; use synthetic data only.
function traceModelInput(label, conversationId, messages) {
  if (process.env.TRACE_MODEL_INPUT !== "1") return;
  console.log(`[model input] ${label} conversation=${conversationId} messages=${messages.length}`);
  messages.forEach((message, index) => console.log(`  ${index + 1}. ${message.role}: ${preview(message.content)}`));
}

/**
 * store.getHistory(id) -> [{ role, content }] oldest first; store.saveTurn(id, prompt, answer).
 * Either may be async. The order of work is what keeps memory correct:
 *   1. read history   2. call the model   3. save the pair only after a non-empty answer.
 * The current prompt is not in the store until step 3, so the model sees it exactly once.
 */
export async function runChatTurn({ llm, store, systemPrompt, conversationId, prompt, label = "chat" }) {
  const history = await store.getHistory(conversationId);

  const messages = [{ role: "system", content: systemPrompt }, ...history, { role: "user", content: prompt }];
  traceModelInput(label, conversationId, messages);

  const answer = await generateText(llm, messages); // throws ProviderError: nothing is saved
  await store.saveTurn(conversationId, prompt, answer);
  return answer;
}
