import test from "node:test";
import assert from "node:assert/strict";
import { validatePassword } from "../lib/password";
import { unwrap } from "../lib/action-result";

test("rejects passwords that bcrypt would silently truncate", () => {
  assert.throws(() => validatePassword("a".repeat(73)));
  assert.throws(() => validatePassword("🔐".repeat(19)));
  assert.equal(validatePassword("a".repeat(72)), "a".repeat(72));
});
test("requires at least twelve characters", () => {
  assert.throws(() => validatePassword("short"));
  assert.equal(validatePassword("a-long-password"), "a-long-password");
});
test("server validation errors reach the form without being treated as success", async () => {
  await assert.rejects(
    () => unwrap(Promise.resolve({ ok: false, error: "Not permitted" })),
    /Not permitted/,
  );
  assert.equal(
    await unwrap(Promise.resolve({ ok: true, value: "saved" })),
    "saved",
  );
});
