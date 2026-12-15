import { generateText } from "../../mern/llm.service.js";
import { STUDY_PLANNER_SYSTEM_PROMPT, buildStudyPlannerPrompt } from "./prompt.js";

// Generation only. Nothing here writes to MongoDB, which is what makes a preview possible.
export function generateStudyPlan(llm, goal, window) {
  return generateText(llm, [
    { role: "system", content: STUDY_PLANNER_SYSTEM_PROMPT },
    { role: "user", content: buildStudyPlannerPrompt(goal, window) },
  ]);
}
