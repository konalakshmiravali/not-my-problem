// Checks a signed payment statement. It contacts nobody: the caller supplies the keys it
// trusts, the dispute it expects and the current time.
import { ALGORITHM, KEY_TYPE, SIGNATURE_TYPE, decodeJson, fromBase64Url } from "./encoding.js";
import { schemaProblem } from "./schema.js";

export const REASONS = {
  MALFORMED: "MALFORMED",
  WRONG_ALGORITHM: "WRONG_ALGORITHM",
  UNTRUSTED_KEY: "UNTRUSTED_KEY",
  BAD_SIGNATURE: "BAD_SIGNATURE",
  EXPIRED: "EXPIRED",
  WRONG_CASE: "WRONG_CASE",
  WRONG_COLLECTOR: "WRONG_COLLECTOR",
};

const HEADER_FIELDS = ["alg", "kid", "typ"];
const MAX_LENGTH = 8192;

/**
 * @param {string} token The signed statement, as a compact JWS.
 * @param {object} expected
 * @param {Record<string, Record<string, JsonWebKey>>} expected.trustedIssuers Public keys by issuer id, then key name.
 * @param {string} expected.caseNumber
 * @param {string} expected.collector
 * @param {Date} [expected.now]
 * @returns {Promise<{ok: true, statement: object, keyName: string} | {ok: false, reason: string, detail: string}>}
 */
export async function verifyStatement(token, { trustedIssuers, caseNumber, collector, now = new Date() }) {
  let header;
  let statement;
  let signature;
  let signed;
  try {
    if (typeof token !== "string" || token.length > MAX_LENGTH) throw new Error("Not a signed statement.");
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("Not a signed statement.");
    header = decodeJson(parts[0]);
    // Checked before the signature is read, because an unsigned token has none.
    if (header.alg !== ALGORITHM) return refuse("WRONG_ALGORITHM", `Only ${ALGORITHM} is accepted.`);
    if (Object.keys(header).some((field) => !HEADER_FIELDS.includes(field))) throw new Error("Unknown header field.");
    statement = decodeJson(parts[1]);
    signature = fromBase64Url(parts[2]);
    signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  } catch (error) {
    return refuse("MALFORMED", error.message);
  }

  const jwk = ownValue(ownValue(trustedIssuers, statement.issuer), header.kid);
  if (!jwk) return refuse("UNTRUSTED_KEY", "No trusted key with that name for that issuer.");
  const key = await crypto.subtle.importKey("jwk", jwk, KEY_TYPE, false, ["verify"]);
  if (!(await crypto.subtle.verify(SIGNATURE_TYPE, key, signature, signed))) {
    return refuse("BAD_SIGNATURE", "The signature does not match the contents.");
  }

  const problem = schemaProblem(statement);
  if (problem) return refuse("MALFORMED", problem);
  if (now.getTime() >= Date.parse(statement.expires_at)) return refuse("EXPIRED", "The statement has expired.");
  if (statement.dispute.case_number !== caseNumber) return refuse("WRONG_CASE", "The statement is for another case.");
  if (statement.dispute.collector !== collector) return refuse("WRONG_COLLECTOR", "The statement is for another collector.");
  return { ok: true, statement, keyName: header.kid };
}

function refuse(reason, detail) {
  return { ok: false, reason: REASONS[reason], detail };
}

function ownValue(object, name) {
  return object && typeof name === "string" && Object.hasOwn(object, name) ? object[name] : undefined;
}
