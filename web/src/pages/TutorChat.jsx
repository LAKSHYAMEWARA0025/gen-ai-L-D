// Week 3 / 02 - multi-conversation chat UI.
//   mode="memory":     POST /api/tutor/chat. The server keeps history in a Map (RAM); this page keeps
//                      transcripts in React state. Both are gone after a refresh / server restart.
//   mode="persistent": POST /api/ai/chat. History is in MongoDB (Week 3 / 03), and the chat list and
//                      transcripts are re-read from the history API, so chats reopen after a refresh.
//
// Three different things are in play, and they are not the same:
//   UI state    - what this page shows (React state).
//   Server data - what the server stored for a conversation ID (Map or MongoDB).
//   Model input - what the server actually sends to the LLM on each request (system + history + prompt).
import React, { useEffect, useState } from "react";
import { api } from "../api.js";

const MODES = {
  memory: { chatPath: "/tutor/chat", title: "Coding tutor · chats in server RAM" },
  persistent: { chatPath: "/ai/chat", title: "Coding tutor · chats saved in MongoDB" },
};

const newChat = () => ({ id: crypto.randomUUID(), title: "New chat", messages: [], loaded: true });
const titleFrom = (text) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);

export default function TutorChat({ mode }) {
  const { chatPath, title } = MODES[mode];

  // One lazy initializer creates the first chat exactly once (not on every render or request).
  const [state, setState] = useState(() => {
    const first = newChat();
    return { chats: { [first.id]: first }, order: [first.id], activeId: first.id };
  });
  const [prompt, setPrompt] = useState("");
  const [pendingId, setPendingId] = useState(null); // the chat that is waiting for a reply, if any
  const [error, setError] = useState("");

  const active = state.chats[state.activeId];
  const busy = pendingId !== null;

  // Immutable update of one chat record, wherever the user is currently looking.
  const updateChat = (id, change) =>
    setState((current) =>
      current.chats[id] ? { ...current, chats: { ...current.chats, [id]: change(current.chats[id]) } } : current,
    );

  // Persistent mode: rebuild the chat list from the database when the page opens.
  useEffect(() => {
    if (mode !== "persistent") return undefined;
    let cancelled = false;
    api("/conversations")
      .then((saved) => {
        if (cancelled) return;
        setState((current) => {
          const chats = { ...current.chats };
          const savedIds = [];
          for (const conversation of saved) {
            if (chats[conversation.id]) continue;
            chats[conversation.id] = { id: conversation.id, title: conversation.title, messages: [], loaded: false };
            savedIds.push(conversation.id);
          }
          return { ...current, chats, order: [...current.order, ...savedIds] };
        });
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [mode]);

  // Persistent mode: fetch a saved transcript the first time its chat is opened.
  useEffect(() => {
    if (mode !== "persistent" || !active || active.loaded) return undefined;
    const id = active.id;
    let cancelled = false;
    api(`/conversations/${id}/messages`)
      .then((data) => !cancelled && updateChat(id, (chat) => ({ ...chat, messages: data.messages, loaded: true })))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [mode, active?.id, active?.loaded]);

  function startNewChat() {
    if (busy) return;
    const chat = newChat(); // a new ID is created only here, on the New Chat action
    setState((current) => ({ chats: { ...current.chats, [chat.id]: chat }, order: [chat.id, ...current.order], activeId: chat.id }));
    setPrompt("");
    setError("");
  }

  function selectChat(id) {
    if (busy) return; // switching is blocked while a reply is pending
    setState((current) => ({ ...current, activeId: id }));
    setPrompt("");
    setError("");
  }

  async function send(event) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || busy || !active.loaded) return;

    const originId = active.id; // captured before awaiting: the reply belongs to this chat
    setPrompt("");
    setError("");
    setPendingId(originId);
    updateChat(originId, (chat) => ({
      ...chat,
      title: chat.messages.length === 0 && chat.title === "New chat" ? titleFrom(text) : chat.title,
      messages: [...chat.messages, { role: "user", content: text, pending: true }],
    }));

    const settleLastMessage = (change) => (chat) => ({
      ...chat,
      messages: chat.messages.map((message, index) => (index === chat.messages.length - 1 ? change(message) : message)),
    });

    try {
      const data = await api(chatPath, "POST", { conversationId: originId, prompt: text });
      updateChat(originId, (chat) => {
        const settled = settleLastMessage(({ pending, ...message }) => message)(chat);
        return { ...settled, messages: [...settled.messages, { role: "assistant", content: data.response }] };
      });
    } catch (err) {
      // No assistant bubble is invented. The server stored nothing for a failed turn,
      // so the prompt is marked as not delivered rather than shown as part of the conversation.
      updateChat(originId, settleLastMessage(({ pending, ...message }) => ({ ...message, failed: true })));
      setError(`${err.message}. Your message was not answered and is not part of the conversation history.`);
    } finally {
      setPendingId(null);
    }
  }

  // Bonus (memory mode). Removing the chat from this page is UI state only; the DELETE request is a
  // separate step that also clears the server's history for that conversation ID.
  async function deleteChat(id) {
    if (busy) return;
    setError("");
    try {
      await api(`/tutor/conversations/${id}`, "DELETE");
    } catch (err) {
      setError(`${err.message}. The chat was removed from this page, but its server history may remain.`);
    }
    setState((current) => {
      const { [id]: removed, ...chats } = current.chats;
      let order = current.order.filter((chatId) => chatId !== id);
      if (order.length === 0) {
        const fresh = newChat();
        chats[fresh.id] = fresh;
        order = [fresh.id];
      }
      return { chats, order, activeId: current.activeId === id ? order[0] : current.activeId };
    });
  }

  return (
    <>
      <h1>{title}</h1>
      <p className="lead">
        {mode === "memory"
          ? "Each chat has its own ID, and the server only sends the model that chat's earlier messages. Nothing here is saved: refreshing the page clears this list, and restarting the server clears its memory."
          : "Each chat's messages are stored in MongoDB under its ID, so chats are listed again after a refresh and still have their history after a server restart. An ID is not a login: anyone using the same ID sees the same chat."}
      </p>

      <div className="chat">
        <section className="panel">
          <button onClick={startNewChat} disabled={busy} style={{ width: "100%", marginBottom: "0.75rem" }}>
            + New chat
          </button>
          {state.order.map((id) => (
            <button
              key={id}
              className={`selectable ${id === state.activeId ? "active" : ""}`}
              disabled={busy}
              onClick={() => selectChat(id)}
            >
              {state.chats[id].title}
            </button>
          ))}
        </section>

        <section className="panel">
          <div className="item-head">
            <span className="muted">Conversation ID: <code>{active.id}</code></span>
            {mode === "memory" && (
              <button className="link" disabled={busy} onClick={() => deleteChat(active.id)}>
                Delete chat and its server history
              </button>
            )}
          </div>

          <div className="messages" aria-live="polite">
            {!active.loaded && <p className="status">Loading saved messages…</p>}
            {active.loaded && active.messages.length === 0 && <p className="muted">Ask a coding question to get started.</p>}
            {active.messages.map((message, index) => (
              <div className={`bubble ${message.role} ${message.failed ? "failed" : ""}`} key={index}>
                <strong>{message.role === "user" ? "You" : "Tutor"}{message.failed ? " · not delivered" : ""}</strong>
                <pre className="pre">{message.content}</pre>
              </div>
            ))}
            {pendingId === active.id && <p className="status" role="status">Tutor is thinking…</p>}
          </div>

          {error && <div role="alert" className="error">{error}</div>}

          <form onSubmit={send}>
            <label>
              Your question
              <textarea
                value={prompt}
                maxLength={4000}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) send(event);
                }}
              />
            </label>
            <button disabled={busy || !prompt.trim() || !active.loaded}>{busy ? "Sending…" : "Send"}</button>
          </form>
        </section>
      </div>
    </>
  );
}
