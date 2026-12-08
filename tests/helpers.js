// Starts an Express app on a random free port and returns a function that POSTs JSON to it.
export async function serve(app) {
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  const post = async (path, body, { raw = false } = {}) => {
    const response = await fetch(base + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw ? body : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };

  return { post, close: () => new Promise((resolve) => server.close(resolve)) };
}

// Keeps the test output readable: the apps log tool calls and upstream failures by design.
export function silenceConsole(t) {
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", () => {});
}
