// Stage 3 (the one the app uses): conversation history in a Map keyed by conversation ID.
//
// Limits to know about:
// - It lives in this process's RAM: every history disappears when the server restarts.
// - A conversation ID only partitions history. It is not authentication: anyone who sends
//   an ID gets that conversation's context.
// - Each history array grows without bound; nothing trims or summarises it.
// - Two simultaneous requests for one ID both read the same history, then both append.

export function createMemoryStore() {
  const conversations = new Map(); // id -> [{ role, content }, ...]

  return {
    // An unseen ID simply has an empty history. Returns a copy so callers cannot mutate the store.
    getHistory(conversationId) {
      return (conversations.get(conversationId) ?? []).map((message) => ({ ...message }));
    },

    // Called only after a successful, non-empty model answer, so a failed turn leaves no trace.
    saveTurn(conversationId, prompt, answer) {
      const history = conversations.get(conversationId) ?? [];
      history.push({ role: "user", content: prompt }, { role: "assistant", content: answer });
      conversations.set(conversationId, history);
    },

    // Removes one conversation and nothing else. Returns whether it existed.
    clear(conversationId) {
      return conversations.delete(conversationId);
    },

    has: (conversationId) => conversations.has(conversationId),
    size: () => conversations.size,
  };
}
