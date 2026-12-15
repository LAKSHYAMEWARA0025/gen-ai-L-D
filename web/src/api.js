const base = import.meta.env.VITE_API_URL || "/api";

// Returns the parsed JSON body, or throws an Error carrying the server's message and HTTP status.
export async function api(path, method = "GET", body) {
  let response;
  try {
    response = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw Object.assign(new Error("Cannot reach the API server. Is it running?"), { status: 0 });
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.error || `Request failed (${response.status})`), { status: response.status });
  }
  return data;
}
