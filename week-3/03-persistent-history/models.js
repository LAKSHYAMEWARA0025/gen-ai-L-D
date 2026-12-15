import mongoose from "mongoose";

// _id is the client's conversation ID string, so one document per conversation is guaranteed.
const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String },
    title: { type: String, required: true, maxlength: 100 }, // first prompt, truncated; never changed afterwards
  },
  { timestamps: true },
);

const messageSchema = new mongoose.Schema(
  {
    // A plain string reference. MongoDB does not enforce it like a foreign key.
    conversationId: { type: String, required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: true },
);
// Serves "one conversation's messages, oldest first"; _id breaks ties between equal timestamps.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export const Conversation = mongoose.model("Conversation", conversationSchema);
export const Message = mongoose.model("Message", messageSchema);
