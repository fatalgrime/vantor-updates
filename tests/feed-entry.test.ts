import assert from "node:assert/strict";
import test from "node:test";
import { feedEntry, restorePublicEntries } from "../lib/feed-entry";
import { sampleEntries } from "../lib/sample";

test("public feed props keep keyword search content without author or asset metadata", () => {
  const entry = {
    ...sampleEntries[0],
    authorId: "private-author-id",
    imageIds: ["internal-asset-id"],
  };
  const card = feedEntry(entry);
  assert.equal(card.body, entry.body);
  assert.equal(card.slug, entry.slug);
  assert.equal(card.publishedAt, entry.publishedAt);
  for (const field of [
    "authorId",
    "imageIds",
    "status",
    "createdAt",
    "updatedAt",
  ]) {
    assert.equal(field in card, false, field);
  }
});

test("a cached scheduled release becomes visible at its exact timestamp with restored Dates", () => {
  const publishedAt = "2026-12-02T12:00:00.000Z";
  const row = {
    ...feedEntry(sampleEntries[0]),
    status: "scheduled",
    publishedAt,
    updatedAt: publishedAt,
  };
  const snapshot = JSON.parse(
    JSON.stringify([row, { ...row, id: "draft", status: "draft" }]),
  );
  assert.equal(
    restorePublicEntries(snapshot, new Date("2026-12-02T11:59:59.999Z")).length,
    0,
  );
  const visible = restorePublicEntries(snapshot, new Date(publishedAt));
  assert.equal(visible.length, 1);
  assert.equal(visible[0].publishedAt?.toISOString(), publishedAt);
  assert.equal(visible[0].updatedAt.getTime(), Date.parse(publishedAt));
  assert.equal(
    snapshot[0].publishedAt,
    publishedAt,
    "reading does not mutate the cached snapshot",
  );
});
