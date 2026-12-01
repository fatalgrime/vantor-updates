import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultSignInEmail,
  resolveSignInEmail,
  switchSignInEmailMode,
  updateSignInEmail,
} from "../lib/sign-in-email";

test("a Vantor username resolves to the selected domain", () => {
  const selection = { ...defaultSignInEmail, input: " john.doe " };
  assert.equal(resolveSignInEmail(selection), "john.doe@vantor.group");
  assert.equal(
    resolveSignInEmail({ ...selection, domain: "updates.vantor.group" }),
    "john.doe@updates.vantor.group",
  );
  assert.equal(resolveSignInEmail({ ...selection, input: "john doe" }), null);
});

test("pasted addresses and mode switches preserve the appropriate email parts", () => {
  const vantor = updateSignInEmail(
    defaultSignInEmail,
    "john.doe@updates.vantor.group",
  );
  assert.deepEqual(vantor, {
    input: "john.doe",
    domain: "updates.vantor.group",
    custom: false,
  });
  const custom = updateSignInEmail(vantor, "john.doe@cvsd.live");
  assert.equal(custom.custom, true);
  assert.equal(resolveSignInEmail(custom), "john.doe@cvsd.live");
  assert.deepEqual(switchSignInEmailMode(custom), vantor);
  assert.equal(
    resolveSignInEmail(switchSignInEmailMode(vantor)),
    "john.doe@updates.vantor.group",
  );
});
