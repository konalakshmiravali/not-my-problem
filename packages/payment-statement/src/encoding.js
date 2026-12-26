export const ALGORITHM = "ES256";
export const KEY_TYPE = { name: "ECDSA", namedCurve: "P-256" };
export const SIGNATURE_TYPE = { name: "ECDSA", hash: "SHA-256" };

export function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Throws unless the text is the one canonical spelling of its bytes, so a token has no
// second form that also verifies.
export function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error("Not base64url.");
  const bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  if (toBase64Url(bytes) !== text) throw new Error("Not canonical base64url.");
  return bytes;
}

export function encodeJson(value) {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

export function decodeJson(text) {
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fromBase64Url(text)));
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("Not a JSON object.");
  return value;
}
