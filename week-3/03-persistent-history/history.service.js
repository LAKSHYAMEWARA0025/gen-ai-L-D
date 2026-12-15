// MongoDB-backed replacement for the Map store: same getHistory/saveTurn interface, now async.
//
// Remaining limits:
// - saveTurn is two writes (metadata upsert, then the message pair), not a transaction. If the
//   process dies between them, a conversation can exist with no messages for that turn.
// - Two simultaneous turns on one ID both read the same history and both append.
// - IDs partition data but prove nothing about who is asking: there is no ownership check.
// - History is sent to the model in full and grows without bound.
import { Conversation, Message } from "./models.js";

const TITLE_LIMIT = 100;

export const mongoHistoryStore = {
  // Only this conversation's messages, oldest first, reduced to what the model needs.
  async getHistory(conversationId) {
    const documents = await Message.find({ conversationId })
      .sort({ createdAt: 1, _id: 1 })
      .select({ role: 1, content: 1, _id: 0 })
      .lean();
    return documents.map(({ role, content }) => ({ role, content }));
  },

  // Called only after a successful answer. Both writes are awaited before the HTTP response.
  async saveTurn(conversationId, prompt, answer) {
    const now = new Date();
    // Upsert: creates the metadata on the first turn; on later turns only updatedAt moves.
    // $setOnInsert is why the title stays the first prompt forever.
    await Conversation.updateOne(
      { _id: conversationId },
      { $setOnInsert: { title: prompt.slice(0, TITLE_LIMIT), createdAt: now }, $set: { updatedAt: now } },
      { upsert: true, timestamps: false },
    );
    // Same timestamp for both: the ascending ObjectIds keep "user" before "assistant".
    await Message.insertMany(
      [
        { conversationId, role: "user", content: prompt, createdAt: now, updatedAt: now },
        { conversationId, role: "assistant", content: answer, createdAt: now, updatedAt: now },
      ],
      { ordered: true },
    );
  },
};

export async function listConversations() {
  const conversations = await Conversation.find().sort({ updatedAt: -1, _id: 1 }).lean();
  return conversations.map(({ _id, title, updatedAt }) => ({ id: _id, title, updatedAt }));
}

// null when the conversation does not exist, so the controller can answer 404.
export async function getConversationMessages(conversationId) {
  if (!(await Conversation.exists({ _id: conversationId }))) return null;
  return mongoHistoryStore.getHistory(conversationId);
}
