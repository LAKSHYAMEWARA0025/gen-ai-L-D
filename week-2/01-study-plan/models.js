// StudyPilot's StudyGoal and StudyPlan models (same fields as the course starter).
import mongoose from "mongoose";

export const PLAN_TEXT_LIMIT = 50000;

const goalSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    topics: {
      type: [String],
      validate: (topics) => topics.length > 0 && topics.every((topic) => topic.trim().length > 0),
    },
    deadline: { type: Date, required: true },
    hoursPerDay: { type: Number, required: true, min: 0.5, max: 24 },
    proficiency: { type: String, enum: ["Beginner", "Intermediate", "Advanced"], default: "Beginner" },
    status: { type: String, enum: ["active", "completed"], default: "active" },
  },
  { timestamps: true }, // updatedAt doubles as the goal "version" for stale-preview detection
);

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 500 },
  completed: { type: Boolean, default: false },
});

const planSchema = new mongoose.Schema(
  {
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyGoal", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    generatedPlan: { type: String, default: "", maxlength: PLAN_TEXT_LIMIT },
    source: { type: String, enum: ["manual", "ai"], default: "manual" },
    tasks: [taskSchema],
    // Bonus: the preview this plan was confirmed from. Unique, so confirming twice cannot save twice.
    previewId: { type: String },
  },
  { timestamps: true },
);
planSchema.index({ previewId: 1 }, { unique: true, partialFilterExpression: { previewId: { $type: "string" } } });

export const StudyGoal = mongoose.model("StudyGoal", goalSchema);
export const StudyPlan = mongoose.model("StudyPlan", planSchema);
