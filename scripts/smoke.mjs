// Run against a production server in sample mode: npm start, then npm run test:smoke.
import assert from "node:assert/strict";
const origin = process.env.SMOKE_ORIGIN ?? "http://127.0.0.1:3000";
const fetch = (input, options = {}) =>
  globalThis.fetch(input, { signal: AbortSignal.timeout(15_000), ...options });
const pageAssets = new Set();
const paths = [
  "/",
  "/companies",
  "/companies/harvesta",
  "/companies/cedar-valley",
  "/companies/faremart",
  "/companies/summit-jump",
  "/companies/vantor-forum",
  "/updates/introducing-a-fresh-way-to-manage-your-harvest",
  "/login",
  "/settings",
  "/terms",
  "/privacy",
  "/search?q=harvest",
  "/search?q=nomatchingrelease",
  "/sitemap.xml",
  "/robots.txt",
];
for (const path of paths) {
  const response = await fetch(origin + path, { redirect: "manual" });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.match(
    response.headers.get("permissions-policy") ?? "",
    /camera=\(\)/,
  );
  assert.match(
    response.headers.get("content-security-policy") ?? "",
    /default-src 'self';.*frame-ancestors 'none'/,
  );
  const body = await response.text();
  if (path === "/login" || path === "/settings")
    assert.match(body, /<meta name="robots" content="noindex, nofollow"/);
  if (path === "/") {
    for (const match of body.matchAll(
      /(?:src|href)="([^\"]*\/_next\/static\/[^\"]+)"/g,
    )) {
      pageAssets.add(match[1].replaceAll("&amp;", "&"));
    }
    assert.ok(
      body.includes("Vantor Updates") &&
        body.includes("Recent updates") &&
        body.includes("Latest update"),
    );
    const searchForm = body.match(
      /<form\b[^>]*class="site-search"[^>]*>[\s\S]*?<\/form>/,
    )?.[0];
    const submit = searchForm?.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0];
    assert.ok(submit, "The server renders the site search submit button.");
    assert.doesNotMatch(submit, /\sdisabled(?:=|\s|>)/);
    assert.match(body, /href="\/terms">Terms of Service<\/a>/);
    assert.match(body, /href="\/privacy">Privacy Policy<\/a>/);
  }
  if (path === "/terms" || path === "/privacy") {
    const title = path === "/terms" ? "Terms of Service" : "Privacy Policy";
    assert.ok(body.includes(`<h1>${title}</h1>`));
    assert.ok(body.includes('href="mailto:updateshelp@vantor.one"'));
    assert.ok(body.includes("Security"));
  }
  if (path === "/companies") {
    assert.match(body, /href="\/companies\/harvesta">View changelog/);
    assert.match(
      body,
      /href="\/updates\/introducing-a-fresh-way-to-manage-your-harvest">Introducing a fresh way to manage your harvest/,
    );
  }
  if (path === "/login") {
    assert.ok(body.includes("Forgot Password?"));
    assert.ok(body.includes("Need access or require help? Contact"));
    assert.ok(body.includes('href="mailto:updateshelp@vantor.one"'));
    assert.ok(body.includes("Email username"));
    assert.ok(body.includes("Use a non Vantor email"));
    assert.match(body, /value="vantor\.group" selected/);
    assert.ok(body.includes('value="updates.vantor.group"'));
  }
  if (path === "/settings") {
    assert.ok(body.includes("You are not signed in."));
    assert.ok(!body.includes("Manage Sign-In Options"));
  }
  if (path === "/search?q=harvest") {
    assert.ok(body.includes("Published updates"));
    assert.ok(body.includes("Introducing a fresh way to manage your harvest"));
  }
  if (path === "/search?q=nomatchingrelease") {
    assert.ok(body.includes("No matching results"));
  }
  if (path === "/updates/introducing-a-fresh-way-to-manage-your-harvest") {
    assert.match(
      body,
      /id="related-updates"[^>]*>More from (?:<!-- -->)?Harvesta/,
    );
  }
  console.log(`PASS ${path}`);
}
const dashboard = await fetch(origin + "/admin", { redirect: "manual" });
assert.equal(dashboard.status, 307);
assert.equal(dashboard.headers.get("location"), "/login");
assert.ok(!(await dashboard.text()).includes("New update"));
console.log("PASS protected dashboard redirects without staff content");
const worker = await fetch(origin + "/api/cron/discord-logs");
assert.equal(worker.status, 401);
console.log("PASS Discord delivery endpoint requires its scheduler secret");
for (const path of [
  "/updates/missing",
  "/companies/missing",
  "/missing-vantor-page",
]) {
  const missing = await fetch(origin + path);
  assert.equal(missing.status, 404, path);
  const body = await missing.text();
  assert.ok(body.includes("Page not found"));
  assert.ok(body.includes("Back to updates"));
  assert.ok(body.includes("Browse companies"));
  console.log(`PASS ${path} renders the custom 404 page`);
}

assert.ok(pageAssets.size > 0, "The homepage references production assets.");
for (const path of pageAssets) {
  const response = await fetch(new URL(path, origin));
  assert.equal(response.status, 200, path);
  assert.match(
    response.headers.get("content-type") ?? "",
    /javascript|text\/css|font\//,
    path,
  );
}
console.log(
  `PASS ${pageAssets.size} homepage scripts and styles load successfully`,
);
const logo = await fetch(origin + "/logo.png");
assert.equal(logo.status, 200);
assert.match(logo.headers.get("content-type") ?? "", /image\/png/);
console.log("PASS navbar and footer logo is available");
const thumbnail = await fetch(
  origin + "/_next/image?url=%2Flogo.png&w=96&q=75",
  { headers: { Accept: "image/webp" } },
);
assert.equal(thumbnail.status, 200);
assert.match(thumbnail.headers.get("content-type") ?? "", /image\/webp/);
assert.ok((await thumbnail.arrayBuffer()).byteLength > 0);
console.log("PASS production image optimization generates a WebP thumbnail");
const missingThumbnail = await fetch(
  origin + "/_next/image?url=%2Fapi%2Fassets%2Fmissing&w=96&q=75",
);
assert.ok(missingThumbnail.status >= 400);
console.log("PASS image optimization cannot serve an unavailable asset");
const asset = await fetch(origin + "/api/assets/missing");
assert.equal(asset.status, 404);
assert.equal(asset.headers.get("cache-control"), "private, no-store");
console.log("PASS unavailable assets are private and not cached");

for (const path of ["/forgot-password", "/reset-password?token=retired"]) {
  const response = await fetch(origin + path);
  assert.equal(response.status, 404, path);
  console.log(`PASS retired email recovery route ${path}`);
}
