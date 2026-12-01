import test from "node:test";
import assert from "node:assert/strict";
import {
  activityDetails,
  activityFailures,
  failureReasons,
} from "../lib/activity-details";

test("activity details name changed fields without exposing stored content", () => {
  const result = activityDetails(
    "Updated entry",
    JSON.stringify({
      before: { title: "Old title", body: "Old body", status: "draft" },
      after: {
        title: "Private title",
        body: "Secret token",
        status: "published",
        passwordHash: "Private hash",
      },
    }),
  );
  assert.deepEqual(result, {
    failed: false,
    details: [
      { label: "Publication status", value: "Published" },
      { label: "Changed fields", value: "Title, Content, Status" },
    ],
  });
});

test("activity displays each publication status as a capitalized label", () => {
  for (const [status, label] of [
    ["draft", "Draft"],
    ["scheduled", "Scheduled"],
    ["published", "Published"],
  ]) {
    assert.deepEqual(
      activityDetails("Created entry", JSON.stringify({ after: { status } }))
        .details,
      [{ label: "Publication status", value: label }],
    );
  }
});

test("activity errors use known reasons and never surface raw error text", () => {
  const action = activityFailures["Save staff"];
  assert.deepEqual(
    activityDetails(
      action,
      JSON.stringify({ reason: "validation", error: "Secret" }),
    ),
    {
      failed: true,
      details: [{ label: "Reason", value: failureReasons.validation }],
    },
  );
  assert.deepEqual(
    activityDetails(action, JSON.stringify({ reason: "Secret" })),
    {
      failed: true,
      details: [{ label: "Reason", value: failureReasons.unexpected }],
    },
  );
});
