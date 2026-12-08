// Small helpers shared by every Express app in this repo.
import express from "express";

export const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

// Message content can be a plain string or an array of content blocks.
export function contentToText(content) {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((block) => (typeof block === "string" ? block : block?.type === "text" ? block.text ?? "" : ""))
      .join("")
      .trim();
  }
  return "";
}

// Final answer of an agent run: the text of the last message only.
// Tool calls and tool results earlier in the list are never returned.
export function finalAgentText(result) {
  return contentToText(result?.messages?.at(-1)?.content);
}

// Prints which tools actually ran during an agent call (names + arguments only).
export function logToolCalls(result) {
  for (const message of result?.messages ?? []) {
    for (const call of message?.tool_calls ?? []) {
      console.log(`[agent trace] ${call.name} ${JSON.stringify(call.args)}`);
    }
  }
}

export function createJsonApp() {
  const app = express();
  app.use(express.json());
  return app;
}

// Malformed JSON -> 400; anything else unexpected -> 500. Register after routes.
export function addErrorHandlers(app) {
  app.use((req, res) => res.status(404).json({ error: "Route not found" }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    console.error("Unexpected error:", err?.message);
    return res.status(500).json({ error: "Internal server error" });
  });
  return app;
}

/**
 * Standard route body for every assignment:
 *   run() resolves to the answer text -> 200 { response }
 *   empty text or a thrown error      -> 502 (generic message, details only in the server log)
 */
export async function respondWithAi(res, run) {
  try {
    const text = await run();
    if (!isNonEmptyString(text)) {
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }
    return res.status(200).json({ response: text.trim() });
  } catch (error) {
    console.error("AI call failed:", error?.message);
    return res.status(502).json({ error: "AI service failed" });
  }
}

// Runs an agent on one user message and returns only its final text.
export async function askAgent(agent, userMessage) {
  const result = await agent.invoke({ messages: [{ role: "user", content: userMessage }] });
  logToolCalls(result);
  return finalAgentText(result);
}

/**
 * Express app for agent endpoints that take { "prompt": "..." }.
 * validateExtra(body) may return an error string for additional body fields.
 * wrap(req, run) may run the agent call inside extra per-request context.
 */
export function createPromptApp(path, agent, { validateExtra, wrap } = {}) {
  const app = createJsonApp();

  app.post(path, async (req, res) => {
    const { prompt } = req.body ?? {};
    if (!isNonEmptyString(prompt)) {
      return res.status(400).json({ error: "A non-empty prompt string is required" });
    }
    const extraError = validateExtra?.(req.body);
    if (extraError) return res.status(400).json({ error: extraError });

    const run = () => askAgent(agent, prompt.trim());
    return respondWithAi(res, () => (wrap ? wrap(req, run) : run()));
  });

  return addErrorHandlers(app);
}

export function start(app, name, defaultPort) {
  const port = Number(process.env.PORT) || defaultPort;
  return app.listen(port, () => console.log(`${name} listening on http://localhost:${port}`));
}
