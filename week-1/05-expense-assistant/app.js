import { createPromptApp } from "../../shared/http.js";
import { requestContext } from "./tools.js";

// POST /expenses/chat { "prompt": "...", "authorizeWrite": true? }
// authorizeWrite is the user's explicit permission for the add_expense bonus tool. It is checked in
// application code: the flag travels with the request, and the model has no way to set it.
export function createApp({ agent }) {
  return createPromptApp("/expenses/chat", agent, {
    validateExtra: (body) =>
      body.authorizeWrite !== undefined && typeof body.authorizeWrite !== "boolean"
        ? "authorizeWrite, when provided, must be true or false"
        : null,
    wrap: (req, run) => requestContext.run({ authorizeWrite: req.body.authorizeWrite === true }, run),
  });
}
