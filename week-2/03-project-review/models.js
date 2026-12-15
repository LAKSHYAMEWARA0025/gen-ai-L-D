import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const rubricSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    assignmentInstructions: { type: String, required: true, maxlength: 5000 },
    criteria: {
      type: [
        {
          _id: false,
          name: { type: String, required: true, trim: true, maxlength: 100 },
          description: { type: String, required: true, trim: true, maxlength: 1000 },
        },
      ],
      validate: (criteria) => criteria.length > 0,
    },
  },
  { timestamps: true },
);

const submissionSchema = new mongoose.Schema(
  {
    rubricId: { type: ObjectId, ref: "Rubric", required: true },
    projectName: { type: String, required: true, trim: true, maxlength: 150 },
    summary: { type: String, required: true, maxlength: 5000 },
    codeExcerpt: { type: String, default: "", maxlength: 20000 }, // optional: a summary-only submission is allowed
    status: { type: String, enum: ["pending", "reviewed"], default: "pending" },
  },
  { timestamps: true },
);

// draftFeedback is what the model wrote and never changes. finalFeedback exists only after an
// instructor explicitly approves, so AI text and released text can never be confused.
const reviewSchema = new mongoose.Schema(
  {
    submissionId: { type: ObjectId, ref: "Submission", required: true, index: true },
    draftFeedback: { type: String, required: true },
    finalFeedback: { type: String },
    status: { type: String, enum: ["draft", "approved"], default: "draft" },
    approvedAt: { type: Date },
  },
  { timestamps: true },
);

export const Rubric = mongoose.model("Rubric", rubricSchema);
export const Submission = mongoose.model("Submission", submissionSchema);
export const Review = mongoose.model("Review", reviewSchema);
