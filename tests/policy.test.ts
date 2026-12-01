import test from "node:test";
import assert from "node:assert/strict";
import {
  canEdit,
  canManage,
  canResetStaffPassword,
  displayStatus,
  isVisible,
} from "../lib/policy";
test("only Super Administrators can reset an existing staff password", () => {
  assert.equal(canResetStaffPassword("super_admin"), true);
  for (const role of ["company_admin", "editor", "viewer", "unknown", ""]) {
    assert.equal(canResetStaffPassword(role), false);
  }
});
test("scheduled entries switch dashboard status at their publication time", () => {
  const release = new Date("2026-11-23T18:00:00Z");
  assert.equal(
    displayStatus("scheduled", release, new Date(release.getTime() - 1)),
    "scheduled",
  );
  assert.equal(displayStatus("scheduled", release, release), "published");
  assert.equal(displayStatus("draft", release, release), "draft");
});
test("unassigned staff cannot write to another company", () => {
  for (const role of ["company_admin", "editor", "viewer"]) {
    assert.equal(canEdit(role, false), false);
    assert.equal(canManage(role, false), false);
  }
});
test("editors can write assigned drafts but cannot manage companies or delete", () => {
  assert.equal(canEdit("editor", true), true);
  assert.equal(canManage("editor", true), false);
  assert.equal(canEdit("viewer", true), false);
});
test("administrators manage only assigned companies unless super administrator", () => {
  assert.equal(canManage("company_admin", true), true);
  assert.equal(canManage("super_admin", false), true);
  assert.equal(canEdit("super_admin", false), true);
});
test("drafts and future releases never appear publicly", () => {
  const now = new Date("2026-11-22");
  assert.equal(isVisible("draft", new Date("2026-11-01"), now), false);
  assert.equal(isVisible("scheduled", new Date("2026-12-01"), now), false);
  assert.equal(isVisible("published", new Date("2026-12-01"), now), false);
  assert.equal(isVisible("published", null, now), false);
  assert.equal(isVisible("scheduled", new Date("2026-11-21"), now), true);
});
