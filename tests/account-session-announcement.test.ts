import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AnnouncementBanners } from "../components/announcement-banners";
import {
  announcementDismissal,
  announcementType,
  safeAnnouncementLink,
} from "../lib/announcement";
import { approximateCountry, describeDevice } from "../lib/session-display";

test("session metadata is bounded and only uses a trusted country code", () => {
  assert.deepEqual(
    describeDevice(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/ABC Safari/604.1",
    ),
    {
      device: "Phone",
      browser: "Safari",
      os: "iOS",
    },
  );
  assert.deepEqual(
    describeDevice("Mozilla/5.0 (Windows NT 10.0) Chrome/132.0 Edg/132.0"),
    {
      device: "Computer",
      browser: "Edge",
      os: "Windows",
    },
  );
  assert.equal(approximateCountry("US", false), null);
  assert.equal(approximateCountry("US", true), "US");
  assert.equal(approximateCountry("XX", true), null);
  assert.equal(approximateCountry("raw user input", true), null);
});

test("announcement CTA accepts only safe site paths and HTTPS destinations", () => {
  assert.equal(announcementType("unknown"), "information");
  assert.equal(
    safeAnnouncementLink("/companies?name=Vantor"),
    "/companies?name=Vantor",
  );
  assert.equal(
    safeAnnouncementLink("https://example.com"),
    "https://example.com/",
  );
  for (const link of [
    "//example.com",
    "/\\example.com",
    "javascript:alert(1)",
    "https://person@example.com",
    "http://example.com",
    "/invalid\npath",
  ])
    assert.equal(safeAnnouncementLink(link), null, link);
});

test("new announcement revision replaces its prior dismissal while old dismissals remain valid", () => {
  const publishedAt = new Date("2026-11-30T17:00:00Z");
  const original = announcementDismissal({
    id: "a",
    publishedAt,
    dismissalRevision: 0,
  });
  const changed = announcementDismissal({
    id: "a",
    publishedAt,
    dismissalRevision: 1,
  });
  assert.equal(original.key, changed.key);
  assert.notEqual(original.version, changed.version);
  assert.match(original.oldKey ?? "", /^vantor-announcement:a:/);
  assert.equal(changed.oldKey, null);
});

test("dismissible announcements wait for browser storage before appearing", () => {
  const announcement = {
    id: "first",
    title: "Dismissible notice",
    message: "Announcement content",
    type: "information",
    linkLabel: null,
    linkUrl: null,
    publishedAt: new Date("2026-11-30T17:00:00Z"),
    dismissalRevision: 0,
    dismissible: true,
  };
  const render = (items: (typeof announcement)[]) =>
    renderToStaticMarkup(createElement(AnnouncementBanners, { items }));

  assert.equal(render([announcement]), "");
  const mixed = render([
    announcement,
    {
      ...announcement,
      id: "second",
      title: "Required notice",
      dismissible: false,
    },
  ]);
  assert.match(mixed, /Required notice/);
  assert.doesNotMatch(mixed, /Dismissible notice/);
});
