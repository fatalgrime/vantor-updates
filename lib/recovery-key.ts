import { createHash, randomBytes } from "node:crypto";

export const recoveryCooldownMs = 24 * 60 * 60 * 1000;
const keyPattern = /^vrk_[a-f0-9]{64}$/;

export function hashRecoveryKey(key: string) {
  const normalized = key.trim();
  return keyPattern.test(normalized)
    ? createHash("sha256").update(normalized).digest("hex")
    : null;
}

export function createRecoveryKey() {
  return `vrk_${randomBytes(32).toString("hex")}`;
}
