// Week 3 / 01 bonus: dependency-free unit tests for the memory service and the two earlier stages.
// Nothing here needs a database, a network or an API key.
import assert from "node:assert/strict";
import { test } from "node:test";
import { runChatTurn } from "../week-3/01-memory-tutor/chat.service.js";
import { createMemoryStore } from "../week-3/01-memory-tutor/memory.service.js";
import { createSharedArrayStore, createStatelessStore } from "../week-3/01-memory-tutor/stages.js";

// A model that records what it was sent and answers "reply N".
function recordingLlm() {
  const inputs = [];
  return {
    inputs,
    invoke: async (messages) => {
      inputs.push(messages.map(({ role, content }) => `${role}: ${content}`));
      return { content: `reply ${inputs.length}` };
    },
  };
}

const turn = (llm, store, conversationId, prompt) =>
  runChatTurn({ llm, store, systemPrompt: "SYSTEM", conversationId, prompt });

test("memory store: an unseen ID has an empty history", () => {
  const store = createMemoryStore();
  assert.deepEqual(store.getHistory("new-chat"), []);
  assert.equal(store.has("new-chat"), false, "reading must not create an entry");
});

test("memory store: turns are kept per conversation, in order", () => {
  const store = createMemoryStore();
  store.saveTurn("a", "q1", "a1");
  store.saveTurn("b", "other", "reply");
  store.saveTurn("a", "q2", "a2");

  assert.deepEqual(store.getHistory("a"), [
    { role: "user", content: "q1" },
    { role: "assistant", content: "a1" },
    { role: "user", content: "q2" },
    { role: "assistant", content: "a2" },
  ]);
  assert.deepEqual(store.getHistory("b"), [
    { role: "user", content: "other" },
    { role: "assistant", content: "reply" },
  ]);
  assert.equal(store.size(), 2);
});

test("memory store: getHistory returns a copy callers cannot use to corrupt the store", () => {
  const store = createMemoryStore();
  store.saveTurn("a", "q1", "a1");
  const copy = store.getHistory("a");
  copy.push({ role: "user", content: "injected" });
  copy[0].content = "tampered";
  assert.deepEqual(store.getHistory("a")[0], { role: "user", content: "q1" });
  assert.equal(store.getHistory("a").length, 2);
});

test("memory store: clearing one conversation leaves the others; the ID can be reused empty", () => {
  const store = createMemoryStore();
  store.saveTurn("a", "q", "a");
  store.saveTurn("b", "q", "a");

  assert.equal(store.clear("a"), true);
  assert.equal(store.clear("a"), false);
  assert.deepEqual(store.getHistory("a"), []);
  assert.equal(store.getHistory("b").length, 2);

  store.saveTurn("a", "fresh", "start");
  assert.deepEqual(store.getHistory("a"), [
    { role: "user", content: "fresh" },
    { role: "assistant", content: "start" },
  ]);
});

test("two store instances share nothing (what a server restart does to Map memory)", () => {
  const beforeRestart = createMemoryStore();
  beforeRestart.saveTurn("a", "q", "a");
  assert.deepEqual(createMemoryStore().getHistory("a"), []);
});

// ---- the three stages, compared by what the model actually receives ----

test("stage 1 stateless: the follow-up reaches the model with no earlier messages", async () => {
  const llm = recordingLlm();
  const store = createStatelessStore();
  await turn(llm, store, "a", "My preferred language is JavaScript.");
  await turn(llm, store, "a", "Which language do I prefer?");
  assert.deepEqual(llm.inputs[1], ["system: SYSTEM", "user: Which language do I prefer?"]);
});

test("stage 2 shared array: follow-ups work, but chat B is sent chat A's messages", async () => {
  const llm = recordingLlm();
  const store = createSharedArrayStore();
  await turn(llm, store, "chat-a", "My preferred language is JavaScript.");
  await turn(llm, store, "chat-b", "Which language do I prefer?");
  assert.deepEqual(llm.inputs[1], [
    "system: SYSTEM",
    "user: My preferred language is JavaScript.", // leaked from chat-a
    "assistant: reply 1",
    "user: Which language do I prefer?",
  ]);
});

test("stage 3 Map: each chat gets its own history, in chronological order, prompt exactly once", async () => {
  const llm = recordingLlm();
  const store = createMemoryStore();
  await turn(llm, store, "chat-a", "My preferred language is JavaScript.");
  await turn(llm, store, "chat-b", "My preferred language is Python.");
  await turn(llm, store, "chat-a", "Which language do I prefer?");
  await turn(llm, store, "chat-b", "Which language do I prefer?");

  assert.deepEqual(llm.inputs[2], [
    "system: SYSTEM",
    "user: My preferred language is JavaScript.",
    "assistant: reply 1",
    "user: Which language do I prefer?",
  ]);
  assert.deepEqual(llm.inputs[3], [
    "system: SYSTEM",
    "user: My preferred language is Python.",
    "assistant: reply 2",
    "user: Which language do I prefer?",
  ]);
});

test("a failed or empty model answer stores nothing", async () => {
  const store = createMemoryStore();
  store.saveTurn("a", "q1", "a1");
  const originalError = console.error;
  console.error = () => {};
  try {
    await assert.rejects(turn({ invoke: async () => { throw new Error("down"); } }, store, "a", "q2"));
    await assert.rejects(turn({ invoke: async () => ({ content: "  " }) }, store, "a", "q3"));
  } finally {
    console.error = originalError;
  }
  assert.equal(store.getHistory("a").length, 2);
});
