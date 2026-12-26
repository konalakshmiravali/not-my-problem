// Small helpers for the three Workers.

export function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

// The request's JSON object, or null when it is not JSON, not an object or too long.
// Asking for the JSON content type also stops other sites from posting here with a plain
// form, because the browser then needs CORS permission that no site gives.
export async function readJson(request, maxBytes) {
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || "")) return null;
  const text = await readText(request, maxBytes);
  if (text === null) return null;
  try {
    const value = JSON.parse(text);
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

// The body as text, or null once it passes maxBytes.
export async function readText(request, maxBytes) {
  if (!request.body) return "";
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
}
