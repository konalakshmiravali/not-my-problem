import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { ROOT } from "./settings.js";

const CURVE = { name: "ECDSA", namedCurve: "P-256" };

export async function createKeyPair(keyName) {
  const pair = await crypto.subtle.generateKey(CURVE, true, ["sign", "verify"]);
  const pick = ({ kty, crv, x, y, d }) => (d ? { kty, crv, x, y, d } : { kty, crv, x, y });
  return {
    keyName,
    privateKey: pick(await crypto.subtle.exportKey("jwk", pair.privateKey)),
    publicKey: pick(await crypto.subtle.exportKey("jwk", pair.publicKey)),
  };
}

export function keyFile(targetName) {
  return path.join(ROOT, ".keys", `${targetName}.json`);
}

// One key pair per target, made once and kept in a git-ignored file.
export async function loadOrCreateKeys(targetName) {
  const file = keyFile(targetName);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const keys = await createKeyPair(`ironleaf-${targetName}-1`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(keys, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  return keys;
}
