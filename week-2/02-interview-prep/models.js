import mongoose from "mongoose";

export const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const RUBRICS = ["conceptual", "coding"];

const profileRef = { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true };

const profileSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, maxlength: 120 },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, required: true },
    topics: { type: [String], validate: (topics) => topics.length > 0 },
  },
  { timestamps: true },
);

const practiceSetSchema = new mongoose.Schema(
  {
    profileId: profileRef,
    questionCount: { type: Number, required: true, min: 1, max: 10 },
    questionsText: { type: String, required: true },
  },
  { timestamps: true },
);

const answerReviewSchema = new mongoose.Schema(
  {
    profileId: profileRef,
    question: { type: String, required: true },
    answer: { type: String, required: true },
    rubric: { type: String, enum: RUBRICS, default: "conceptual" },
    feedback: { type: String, required: true },
  },
  { timestamps: true },
);

export const InterviewProfile = mongoose.model("InterviewProfile", profileSchema);
export const PracticeSet = mongoose.model("PracticeSet", practiceSetSchema);
export const AnswerReview = mongoose.model("AnswerReview", answerReviewSchema);
