import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { Markdown } from "../components/markdown";
import {
  editableMarkdownImages,
  markdownImageIds,
} from "../lib/markdown-assets";
import {
  markdownCode,
  markdownImage,
  markdownLink,
  prefixMarkdownLines,
  wrapMarkdown,
} from "../lib/markdown-editor";
import { optimizeImage } from "../lib/optimize-image";

test("editor formatting preserves text and selects the content inside markers", () => {
  assert.deepEqual(wrapMarkdown("one two", { start: 4, end: 7 }, "**"), {
    value: "one **two**",
    start: 6,
    end: 9,
  });
  assert.equal(
    prefixMarkdownLines("\nalpha\nbeta", { start: 0, end: 7 }, () => "> ")
      .value,
    "> \n> alpha\nbeta",
  );
  const fenced = markdownCode(
    "print(`value`)",
    { start: 0, end: 14 },
    "python",
  );
  assert.equal(fenced.value, "```python\nprint(`value`)\n```");
  assert.equal(fenced.value.slice(fenced.start, fenced.end), "print(`value`)");
  assert.equal(markdownLink("javascript:alert(1)", "Bad link"), null);
  assert.equal(
    markdownLink("https://example.com/a(b)", "Docs"),
    "[Docs](<https://example.com/a(b)>)",
  );
});

test("uploaded images retain accessible labels, captions, and reference IDs", () => {
  const image = markdownImage("/api/assets/photo", "Trail [east]", 'Gate "A"');
  const body = "# Overview\n\n" + image;
  assert.deepEqual(markdownImageIds(body), ["photo"]);
  assert.deepEqual(editableMarkdownImages(body), [
    {
      url: "/api/assets/photo",
      alt: "Trail [east]",
      caption: 'Gate "A"',
      start: 12,
      end: body.length,
    },
  ]);
});

test("published and preview Markdown render rich content without unsafe markup or URLs", () => {
  const body = [
    "++underlined++ ~~removed~~ **strong**",
    "> [!NOTE]\n> **Check** the details.",
    "- [x] Done",
    "| Name | Value |\n| --- | --- |\n| One | Two |",
    "```js\nconst value = 42;\n```",
    '![Gate](/api/assets/photo "East gate")',
    '<img src="/outside" onerror="alert(1)">',
    "[Unsafe](javascript:alert%281%29)",
    "![External](https://example.com/image.png)",
  ].join("\n\n");
  const html = renderToStaticMarkup(createElement(Markdown, { body }));
  assert.match(
    html,
    /<u>underlined<\/u> <del>removed<\/del> <strong>strong<\/strong>/,
  );
  assert.match(html, /markdown-callout-note/);
  assert.match(html, /<strong>Check<\/strong>/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /<table>/);
  assert.match(html, /class="hljs-keyword">const/);
  assert.match(
    html,
    /<figure><img[^>]*src="\/api\/assets\/photo"[^>]*alt="Gate"[^>]*\/><figcaption>East gate<\/figcaption>/,
  );
  assert.doesNotMatch(
    html,
    /<img[^>]*(?:onerror|outside|example\.com)|href="javascript:/,
  );
});

test("image optimization bounds dimensions and rejects fake or unsupported files", async () => {
  const png = await sharp({
    create: { width: 2500, height: 200, channels: 3, background: "#203c78" },
  })
    .png()
    .toBuffer();
  const image = await sharp(await optimizeImage(png)).metadata();
  assert.equal(image.format, "webp");
  assert.equal(image.width, 2400);
  assert.ok(image.height <= 200);
  await assert.rejects(
    optimizeImage(png.subarray(0, 24)),
    /could not be decoded/,
  );
  await assert.rejects(
    optimizeImage(Buffer.from("<svg>")),
    /Use a PNG, JPEG, or WebP/,
  );
});
