// Week 3 over HTTP: the Map-backed tutor (01) and the MongoDB-backed chat with history routes (03).
// The model is scripted, so "recalls JavaScript" is checked as "the earlier messages were sent to it".
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import mongoose from "mongoose";
import { Conversation, Message } from "../week-3/03-persistent-history/models.js";
import { createFakeLlm, serveApi, startDatabase } from "./mern-helpers.js";

let stopDatabase;
let api;
const llm = createFakeLlm();

before(async () => {
  stopDatabase = await startDatabase();
  api = await serveApi(llm);
});
after(async () => {
  await api.close();
  if (mongoose.connection.readyState !== 0) await stopDatabase();
});
beforeEach(async () => {
  if (mongoose.connection.readyState === 1) await Promise.all([Conversation.deleteMany({}), Message.deleteMany({})]);
  llm.calls.length = 0;
  llm.reply = (messages) => `answer to: ${messages.at(-1).content}`;
  console.error = () => {};
});

// What the model received on the latest call, as "role: content" lines without the system prompt.
const sent = () => llm.calls.at(-1).slice(1).map(({ role, content }) => `${role}: ${content}`);
const uniqueId = (name) => `${name}-${Math.random().toString(36).slice(2, 10)}`;

for (const [title, path] of [
  ["week 3 / 01 tutor with Map memory", "/tutor/chat"],
  ["week 3 / 03 chat with MongoDB memory", "/ai/chat"],
]) {
  describe(`${title}: shared chat contract`, () => {
    test("response shape, and the first turn sends only system + current prompt", async () => {
      const conversationId = uniqueId("chat");
      const { status, body } = await api.post(path, { conversationId, prompt: "  Explain closures.  " });
      assert.equal(status, 200);
      assert.deepEqual(body, { conversationId, response: "answer to: Explain closures." });
      assert.equal(llm.calls[0][0].role, "system");
      assert.deepEqual(sent(), ["user: Explain closures."]);
    });

    test("follow-ups receive that conversation's earlier messages in order, and no other chat's", async () => {
      const a = uniqueId("a");
      const b = uniqueId("b");
      await api.post(path, { conversationId: a, prompt: "My preferred language is JavaScript." });
      await api.post(path, { conversationId: b, prompt: "My preferred language is Python." });

      await api.post(path, { conversationId: a, prompt: "Which language do I prefer?" });
      assert.deepEqual(sent(), [
        "user: My preferred language is JavaScript.",
        "assistant: answer to: My preferred language is JavaScript.",
        "user: Which language do I prefer?",
      ]);

      await api.post(path, { conversationId: b, prompt: "Which language do I prefer?" });
      assert.deepEqual(sent(), [
        "user: My preferred language is Python.",
        "assistant: answer to: My preferred language is Python.",
        "user: Which language do I prefer?",
      ]);
    });

    test("missing or malformed ID, or empty prompt -> 400 without calling the model", async () => {
      const invalid = [
        { prompt: "hi" },
        { conversationId: "", prompt: "hi" },
        { conversationId: "has space", prompt: "hi" },
        { conversationId: "a/b", prompt: "hi" },
        { conversationId: "x".repeat(101), prompt: "hi" },
        { conversationId: 7, prompt: "hi" },
        { conversationId: { $ne: "" }, prompt: "hi" },
        { conversationId: "ok" },
        { conversationId: "ok", prompt: "   " },
        { conversationId: "ok", prompt: 5 },
        { conversationId: "ok", prompt: "x".repeat(4001) },
      ];
      for (const body of invalid) assert.equal((await api.post(path, body)).status, 400, JSON.stringify(body).slice(0, 60));
      assert.equal(llm.calls.length, 0);
      assert.equal((await api.post(path, { conversationId: "A_b-1", prompt: "hi" })).status, 200);
    });

    test("model failure -> 502 and the successful history is unchanged", async () => {
      const conversationId = uniqueId("fail");
      await api.post(path, { conversationId, prompt: "first" });

      for (const reply of [new Error("provider down"), ""]) {
        llm.reply = reply;
        assert.equal((await api.post(path, { conversationId, prompt: "lost turn" })).status, 502);
      }

      llm.reply = "ok";
      await api.post(path, { conversationId, prompt: "second" });
      assert.deepEqual(sent(), ["user: first", "assistant: answer to: first", "user: second"]);
    });
  });
}

describe("week 3 / 01 tutor: clearing and restarting", () => {
  test("DELETE clears one conversation (204) and leaves the other intact", async () => {
    const a = uniqueId("a");
    const b = uniqueId("b");
    await api.post("/tutor/chat", { conversationId: a, prompt: "A fact" });
    await api.post("/tutor/chat", { conversationId: b, prompt: "B fact" });

    const cleared = await api.del(`/tutor/conversations/${a}`);
    assert.equal(cleared.status, 204);
    assert.equal(cleared.body, null);

    await api.post("/tutor/chat", { conversationId: a, prompt: "What did I say?" });
    assert.deepEqual(sent(), ["user: What did I say?"]);

    await api.post("/tutor/chat", { conversationId: b, prompt: "What did I say?" });
    assert.deepEqual(sent(), ["user: B fact", "assistant: answer to: B fact", "user: What did I say?"]);

    assert.equal((await api.del(`/tutor/conversations/${uniqueId("never-used")}`)).status, 204);
    assert.equal((await api.del("/tutor/conversations/bad%20id")).status, 400);
  });

  test("restarting the backend loses every Map history", async () => {
    const conversationId = uniqueId("restart");
    await api.post("/tutor/chat", { conversationId, prompt: "Remember this" });

    const restarted = await serveApi(llm); // a new app instance has a new, empty Map
    await restarted.post("/tutor/chat", { conversationId, prompt: "What did I say?" });
    await restarted.close();
    assert.deepEqual(sent(), ["user: What did I say?"]);
  });
});

describe("week 3 / 03 persistent history", () => {
  const chat = (conversationId, prompt) => api.post("/ai/chat", { conversationId, prompt });

  test("first turn -> one conversation and two messages; second turn -> same metadata, four messages", async () => {
    const id = uniqueId("persist");
    await chat(id, `${"T".repeat(120)} first prompt`);
    assert.equal(await Conversation.countDocuments(), 1);
    assert.equal(await Message.countDocuments({ conversationId: id }), 2);
    const first = await Conversation.findById(id).lean();
    assert.equal(first.title, "T".repeat(100), "title is the first prompt truncated to 100 characters");

    await new Promise((resolve) => setTimeout(resolve, 5));
    await chat(id, "second prompt");
    assert.equal(await Conversation.countDocuments(), 1);
    assert.equal(await Message.countDocuments({ conversationId: id }), 4);
    const second = await Conversation.findById(id).lean();
    assert.equal(second.title, first.title, "the original title is retained");
    assert.equal(second.createdAt.getTime(), first.createdAt.getTime());
    assert.ok(second.updatedAt > first.updatedAt);
  });

  test("restart: a new server instance still sends the stored history to the model", async () => {
    const id = uniqueId("survives");
    await chat(id, "My preferred language is JavaScript.");

    const restarted = await serveApi(llm);
    await restarted.post("/ai/chat", { conversationId: id, prompt: "Which language do I prefer?" });
    await restarted.close();
    assert.deepEqual(sent(), [
      "user: My preferred language is JavaScript.",
      "assistant: answer to: My preferred language is JavaScript.",
      "user: Which language do I prefer?",
    ]);
  });

  test("messages with identical timestamps still come back in insertion order", async () => {
    const id = uniqueId("ties");
    await chat(id, "one");
    await chat(id, "two");
    await Message.updateMany({ conversationId: id }, { createdAt: new Date("2026-12-09T00:00:00Z") }, { timestamps: false });

    const { body } = await api.get(`/conversations/${id}/messages`);
    assert.deepEqual(body.messages.map((message) => message.content), ["one", "answer to: one", "two", "answer to: two"]);
  });

  test("GET /conversations lists id, title and updatedAt, most recently active first", async () => {
    const older = uniqueId("older");
    const newer = uniqueId("newer");
    await chat(older, "Older chat");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await chat(newer, "Newer chat");

    let list = await api.get("/conversations");
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.map((item) => [item.id, item.title]), [[newer, "Newer chat"], [older, "Older chat"]]);
    assert.deepEqual(Object.keys(list.body[0]).sort(), ["id", "title", "updatedAt"]);

    await new Promise((resolve) => setTimeout(resolve, 5));
    await chat(older, "A follow-up moves it to the top");
    list = await api.get("/conversations");
    assert.deepEqual(list.body.map((item) => item.id), [older, newer]);
    assert.equal(list.body[0].title, "Older chat");
  });

  test("GET messages: role and content only, in order; unknown -> 404; malformed ID -> 400; no model call", async () => {
    const id = uniqueId("read");
    await chat(id, "Hello");
    llm.calls.length = 0;

    const { status, body } = await api.get(`/conversations/${id}/messages`);
    assert.equal(status, 200);
    assert.deepEqual(body, {
      conversationId: id,
      messages: [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "answer to: Hello" },
      ],
    });
    assert.equal((await api.get(`/conversations/${uniqueId("nobody")}/messages`)).status, 404);
    assert.equal((await api.get("/conversations/bad%20id/messages")).status, 400);
    assert.equal(llm.calls.length, 0);
  });

  test("provider failure writes nothing, not even conversation metadata", async () => {
    llm.reply = new Error("provider down");
    assert.equal((await chat(uniqueId("never"), "hello")).status, 502);
    assert.equal(await Conversation.countDocuments(), 0);
    assert.equal(await Message.countDocuments(), 0);
  });

  // Keep this test last: it disconnects the database.
  test("database unavailable -> controlled 500 with no false success and no model call", async () => {
    await stopDatabase();
    llm.calls.length = 0;

    const chatResult = await chat(uniqueId("down"), "hello");
    assert.equal(chatResult.status, 500);
    assert.deepEqual(chatResult.body, { error: "Server error" });
    assert.equal(llm.calls.length, 0, "history could not be read, so the model was never asked");

    assert.equal((await api.get("/conversations")).status, 500);
    assert.equal((await api.post("/plans/preview", { goalId: "64b000000000000000000000" })).status, 500);
  });
});
