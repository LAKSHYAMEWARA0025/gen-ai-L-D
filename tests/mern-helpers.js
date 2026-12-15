// Test support for the Week 2 / Week 3 API: a throwaway in-memory MongoDB and a scripted model.
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { createApp } from "../mern/app.js";
import "../mern/db.js"; // applies the same mongoose settings the real server uses

export async function startDatabase() {
  const server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri("test"));
  await Promise.all(Object.values(mongoose.models).map((model) => model.init())); // build indexes
  return async () => {
    await mongoose.disconnect();
    await server.stop();
  };
}

// Stand-in for the LangChain model. Set llm.reply to a string, "" or an Error; read llm.calls.
export function createFakeLlm(reply = "model text") {
  const llm = {
    reply,
    calls: [],
    async invoke(messages) {
      llm.calls.push(messages);
      const current = typeof llm.reply === "function" ? llm.reply(messages) : llm.reply;
      if (current instanceof Error) throw current;
      return { content: current };
    },
  };
  return llm;
}

// Serves createApp({ llm }) on a random port; returns request helpers.
export async function serveApi(llm) {
  const server = await new Promise((resolve) => {
    const listening = createApp({ llm }).listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  const request = async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  };

  return {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body ?? {}),
    patch: (path, body) => request("PATCH", path, body ?? {}),
    del: (path) => request("DELETE", path),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export const UNKNOWN_ID = "64b000000000000000000000"; // well-formed, but no such document

export function daysFromToday(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}
