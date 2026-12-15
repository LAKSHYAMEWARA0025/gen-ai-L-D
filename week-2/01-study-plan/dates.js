// Deterministic date and budget rules. No AI here, so they can be tested without Gemini.
import { badRequest } from "../../mern/http.js";

export const MAX_PLAN_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const utcMidnight = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

// Calendar days from today to the deadline, counting both ends, in UTC.
export function inclusiveDays(deadline, now = new Date()) {
  return Math.round((utcMidnight(new Date(deadline)) - utcMidnight(now)) / DAY_MS) + 1;
}

// The hard limits the application enforces. A prompt instruction could not guarantee these.
export function planWindow(goal, now = new Date()) {
  const days = inclusiveDays(goal.deadline, now);
  if (days <= 0) throw badRequest("The study goal's deadline has already passed");
  if (days > MAX_PLAN_DAYS) throw badRequest(`AI plans support at most ${MAX_PLAN_DAYS} days`);
  return { days, availableHours: Math.round(days * goal.hoursPerDay * 100) / 100 };
}
