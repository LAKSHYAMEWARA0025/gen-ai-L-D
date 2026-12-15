# Week 3 — Conversation memory

Setup and run instructions are in the [root README](../README.md). Each milestone is kept separately so the
earlier ones can still be run and evaluated:

| Milestone | Where | How to see it |
| --- | --- | --- |
| Stage 1: stateless | [`01-memory-tutor/stages.js`](01-memory-tutor/stages.js) | `npm run w3:stages` |
| Stage 2: one shared array | [`01-memory-tutor/stages.js`](01-memory-tutor/stages.js) | `npm run w3:stages` |
| Stage 3: Map keyed by conversation ID (**Assignment 01**) | [`01-memory-tutor/`](01-memory-tutor) | `POST /api/tutor/chat` |
| React multi-chat UI (**Assignment 02**) | [`web/src/pages/TutorChat.jsx`](../web/src/pages/TutorChat.jsx) | "02 Chat (server RAM)" page |
| MongoDB history (**Assignment 03**) | [`03-persistent-history/`](03-persistent-history) | `POST /api/ai/chat`, "03 Chat (MongoDB)" page |

Ready-to-send requests: [`requests.http`](requests.http).

## API

| Method and path | Body | Result |
| --- | --- | --- |
| `POST /api/tutor/chat` | `{ conversationId, prompt }` | 200 `{ conversationId, response }`. History in a Map. |
| `DELETE /api/tutor/conversations/:id` | | 204. Clears that one Map conversation. |
| `POST /api/ai/chat` | `{ conversationId, prompt }` | 200 `{ conversationId, response }`. History in MongoDB. |
| `GET /api/conversations` | | 200 `[{ id, title, updatedAt }]`, most recently active first |
| `GET /api/conversations/:id/messages` | | 200 `{ conversationId, messages: [{ role, content }] }`; 404 if unknown |

`conversationId` must be 1–100 letters, digits, hyphens or underscores; `prompt` is 1–4000 characters.
400 invalid input, 404 unknown conversation, 502 model failure, 500 database failure.

## How memory works

The model remembers nothing between calls. On every request the server builds the full input itself:

```
system prompt  +  this conversation's earlier user/assistant messages (oldest first)  +  the new prompt
```

Both chat endpoints share one handler (`01-memory-tutor/chat.service.js`); only the store differs.
The order of work matters:

1. Read the history for this ID.
2. Call the model.
3. Only after a non-empty answer, store the user message and the assistant message.

So a failed turn leaves no trace, and the current prompt reaches the model exactly once (it is not in the
store yet when the input is built).

For MongoDB (Assignment 03), history is read with one query on `Message`
(`find({ conversationId }).sort({ createdAt: 1, _id: 1 })`, lean, projected to `role` and `content`), which the
compound index `{ conversationId, createdAt, _id }` serves. `_id` breaks ties between equal timestamps.
A successful turn does an upsert on `Conversation` (`$setOnInsert` keeps the first prompt as the title) and
then inserts the two messages; both writes are awaited before the response.

## Seeing the model input

- `npm run w3:stages` sends the same two-chat script through all three stages against the real model and
  prints what the model received each time. In stage 2, chat B's request contains chat A's messages.
- Set `TRACE_MODEL_INPUT=1` before `npm run api` to print the role and first 60 characters of every message
  sent to the model. Use synthetic conversations only when tracing.

## Assignment 02: the chat UI

- `crypto.randomUUID()` is called in a lazy `useState` initializer (first chat) and in the New Chat handler,
  never per request.
- State is an active ID plus a keyed collection of chat records `{ id, title, messages }`; the visible
  transcript is derived from the active ID. Titles are the first message, truncated (no LLM call).
- Sending and switching are both disabled while a reply is pending, and the reply is also appended by the
  ID captured before the request, so it cannot land in another chat.
- A failed request shows the error and marks the prompt "not delivered". No assistant message is invented.
- **Bonus:** "Delete chat and its server history" removes the chat from the page (UI state) and also sends
  `DELETE /api/tutor/conversations/:id` (server memory). These are two different things.
- **Assignment 03 bonus:** the MongoDB page loads `GET /api/conversations` on open and fetches a transcript the
  first time a saved chat is selected, so chats reopen after a browser refresh.

Three things that are easy to confuse:

| | Lives in | Lost when |
| --- | --- | --- |
| UI state (what the page shows) | React state in the browser | the page is refreshed |
| Server history | a Map in RAM (01) or MongoDB (03) | the server restarts (Map only) |
| Model input | built fresh by the server for each request | immediately; the model keeps nothing |

## Limits that remain

- **RAM lifetime:** Map histories vanish on restart. MongoDB histories do not.
- **Authorization:** a conversation ID only partitions data. It is not a login and proves nothing about the
  caller; anyone who sends an ID gets that conversation. This is a local, single-user classroom app.
- **Concurrent turns:** two simultaneous requests on one ID both read the same history and both append, so
  their order is not guaranteed.
- **Writes are not atomic:** the metadata upsert and the message insert are two operations. If the process
  dies between them, a conversation document can exist without that turn's messages.
- **Growing context:** the whole history is sent every time. Nothing trims or summarises it, so long chats cost
  more and will eventually exceed the model's context window.
