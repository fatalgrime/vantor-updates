import test from "node:test";
import assert from "node:assert/strict";
import { sampleCompanies, sampleEntries } from "../lib/sample";
import { searchPublicContent } from "../lib/search";

test("search matches terms across company names and published update text", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const { companies, updates } = searchPublicContent(
    "harvesta",
    sampleCompanies,
    sampleEntries,
    now,
  );
  assert.equal(companies[0]?.name, "Harvesta");
  assert.ok(
    updates.length > 0 &&
      updates.every(({ company }) => company.name === "Harvesta"),
  );
  assert.ok(
    searchPublicContent(
      "harvesta smarter insights",
      sampleCompanies,
      sampleEntries,
      now,
    ).updates.length > 0,
  );
});

test("search excludes drafts and future releases even when they match exactly", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const entry = { ...sampleEntries[0], title: "Unique searchable example" };
  const options = [
    { ...entry, id: "draft", status: "draft", publishedAt: now },
    {
      ...entry,
      id: "future",
      status: "scheduled",
      publishedAt: new Date(now.getTime() + 1),
    },
    { ...entry, id: "released", status: "scheduled", publishedAt: now },
  ];
  assert.deepEqual(
    searchPublicContent(entry.title, sampleCompanies, options, now).updates.map(
      ({ entry }) => entry.id,
    ),
    ["released"],
  );
});
