import { ALGORITHM, KEY_TYPE, SIGNATURE_TYPE, encodeJson, toBase64Url } from "./encoding.js";
import { schemaProblem } from "./schema.js";

/**
 * Signs a statement that fits the schema.
 *
 * @param {object} statement
 * @param {{keyName: string, privateKey: JsonWebKey}} key
 * @returns {Promise<string>} A compact JWS.
 */
export async function signStatement(statement, { keyName, privateKey }) {
  const problem = schemaProblem(statement);
  if (problem) throw new Error(`This statement cannot be signed. ${problem}`);
  return signToken({ alg: ALGORITHM, kid: keyName, typ: "payment-statement+jws" }, statement, privateKey);
}

// Signs anything, without checks. The fixture generator needs it to make bad statements.
export async function signToken(header, payload, privateKey) {
  const key = await crypto.subtle.importKey("jwk", privateKey, KEY_TYPE, false, ["sign"]);
  const text = `${encodeJson(header)}.${encodeJson(payload)}`;
  const signature = await crypto.subtle.sign(SIGNATURE_TYPE, key, new TextEncoder().encode(text));
  return `${text}.${toBase64Url(new Uint8Array(signature))}`;
}
