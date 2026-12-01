import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CompanyIcon } from "../components/update-card";
import { sampleCompanies } from "../lib/sample";

test("company badges preload responsive thumbnails instead of downloading the original upload", () => {
  const html = renderToStaticMarkup(
    createElement(CompanyIcon, {
      company: { ...sampleCompanies[0], logo: "/api/assets/company-test-logo" },
      size: 36,
    }),
  );
  assert.match(
    html,
    /src="\/_next\/image\?url=%2Fapi%2Fassets%2Fcompany-test-logo/,
  );
  assert.match(html, /srcSet="[^"]+w=48[^"]+1x,[^"]+w=96[^"]+2x"/);
  assert.match(html, /rel="preload"/);
  assert.doesNotMatch(html, /(?:src|href)="\/api\/assets\/company-test-logo"/);
});

test("companies without a logo retain their initials and allocate the badge size", () => {
  const html = renderToStaticMarkup(
    createElement(CompanyIcon, {
      company: { ...sampleCompanies[0], logo: null },
      size: 40,
    }),
  );
  assert.ok(html.includes(sampleCompanies[0].initials));
  assert.match(html, /width:40px;height:40px/);
  assert.doesNotMatch(html, /<img|preload/);
});
