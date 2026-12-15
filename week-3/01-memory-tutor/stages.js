// The two intermediate stages from the assignment, kept so each can be demonstrated and tested.
// The application itself uses stage 3: memory.service.js (a Map keyed by conversation ID).

// Stage 1 - stateless: remembers nothing, so the model sees only system + current prompt.
export function createStatelessStore() {
  return {
    getHistory: () => [],
    saveTurn: () => {},
  };
}

// Stage 2 - ONE array shared by everybody. It gives follow-ups a memory, but every caller
// reads and writes the same history, so one student's messages leak into another's context.
// Never use this in an application: it exists to show why stage 3 is needed.
export function createSharedArrayStore() {
  const history = [];
  return {
    getHistory: () => history.map((message) => ({ ...message })), // the conversation ID is ignored
    saveTurn(_conversationId, prompt, answer) {
      history.push({ role: "user", content: prompt }, { role: "assistant", content: answer });
    },
  };
}
