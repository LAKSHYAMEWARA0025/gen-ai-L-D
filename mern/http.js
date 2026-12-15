// Errors and validators shared by the Week 2 and Week 3 routes.
import mongoose from "mongoose";

// Thrown anywhere in a controller; the error handler turns it into that HTTP status.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const badRequest = (message) => new HttpError(400, message);
export const notFound = (message) => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

// The model call failed or returned nothing -> 502. Kept distinct from database errors (500).
export class ProviderError extends Error {}

export const isObjectId = (value) => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);

export function requireObjectId(value, name) {
  if (!isObjectId(value)) throw badRequest(`${name} must be a valid 24-character ID`);
  return value;
}

// Trimmed, non-blank string within a length limit, or a 400.
export function requireText(value, name, maxLength) {
  if (typeof value !== "string" || !value.trim()) throw badRequest(`${name} must be a non-empty string`);
  const text = value.trim();
  if (text.length > maxLength) throw badRequest(`${name} must be at most ${maxLength} characters`);
  return text;
}

// Same, but the field may be left out or blank.
export function optionalText(value, name, maxLength) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") throw badRequest(`${name} must be a string`);
  const text = value.trim();
  if (text.length > maxLength) throw badRequest(`${name} must be at most ${maxLength} characters`);
  return text;
}

export function requireOneOf(value, name, allowed) {
  if (!allowed.includes(value)) throw badRequest(`${name} must be one of: ${allowed.join(", ")}`);
  return value;
}

export function requireStringList(value, name, { maxItems = 20, maxLength = 100 } = {}) {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxItems) {
    throw badRequest(`${name} must be an array of 1 to ${maxItems} strings`);
  }
  return value.map((item) => requireText(item, `each item of ${name}`, maxLength));
}

export function addErrorHandlers(app) {
  app.use((req, res) => res.status(404).json({ error: "Route not found" }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof ProviderError) return res.status(502).json({ error: err.message });
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must be valid JSON" });
    if (err?.type === "entity.too.large") return res.status(400).json({ error: "Request body is too large" });
    if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ error: err.message });
    }
    // Database and unexpected failures: log the kind, never leak details to the client.
    console.error("Server error:", err?.name, err?.message);
    return res.status(500).json({ error: "Server error" });
  });
  return app;
}
