import assert from "node:assert/strict";
import test from "node:test";
import { getContrastRatio } from "@mui/material/styles";
import { companyBrand } from "../lib/company-brand";

test("brand accents stay readable on both surfaces in each theme", () => {
  for (const color of [
    "#ffffff",
    "#000000",
    "#ffff00",
    "#00ff00",
    "#30866b",
    "#5274bc",
    "#c48539",
    "#8a65bb",
    "#387eac",
  ]) {
    const brand = companyBrand(color);
    assert.equal(brand.base, color);
    for (const background of ["#f7f9fc", "#ffffff"]) {
      assert.ok(
        getContrastRatio(brand.light, background) >= 4.5,
        `${color} on ${background}`,
      );
    }
    for (const background of ["#0e1626", "#172238"]) {
      assert.ok(
        getContrastRatio(brand.dark, background) >= 4.5,
        `${color} on ${background}`,
      );
    }
  }
});

test("invalid saved colors fall back to Vantor blue", () => {
  assert.equal(companyBrand("invalid").base, "#203c78");
});
