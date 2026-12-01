import test from "node:test";
import assert from "node:assert/strict";
import { createRecoveryKey, hashRecoveryKey } from "../lib/recovery-key";

test("generated recovery keys are unique and hashed consistently after paste", () => {
  const first = createRecoveryKey();
  const second = createRecoveryKey();
  assert.match(first, /^vrk_[a-f0-9]{64}$/);
  assert.notEqual(first, second);
  assert.match(hashRecoveryKey(first) ?? "", /^[a-f0-9]{64}$/);
  assert.equal(hashRecoveryKey(` ${first}\n`), hashRecoveryKey(first));
  assert.notEqual(hashRecoveryKey(first), hashRecoveryKey(second));
  assert.equal(hashRecoveryKey(first.slice(0, -1)), null);
});
