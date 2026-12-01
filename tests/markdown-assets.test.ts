import test from "node:test";
import assert from "node:assert/strict";
import { markdownImageIds } from "../lib/markdown-assets";

test("only local assets rendered as Markdown images count as image references", () => {
  const body = [
    "![inline](/api/assets/inline)",
    "![ref][picture]",
    "[picture]: /api/assets/reference",
    "![duplicate](/api/assets/inline)",
    "[link](/api/assets/link)",
    "`![code](/api/assets/code)`",
    "<img src='/api/assets/html'>",
    "![external](https://example.invalid/api/assets/external)",
    "![query](/api/assets/query?download=1)",
    "[unused]: /api/assets/unused",
  ].join("\n\n");
  assert.deepEqual(markdownImageIds(body), ["inline", "reference"]);
});
