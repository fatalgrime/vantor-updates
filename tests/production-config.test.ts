import assert from "node:assert/strict";
import test from "node:test";
import { productionConfigErrors } from "../lib/production-config";

const valid = {
  DATABASE_URL:
    "postgresql://user:private-db-password@example.com/app?sslmode=require",
  NEXTAUTH_URL: "https://updates.example.com",
  NEXTAUTH_SECRET: "random-test-secret-with-at-least-32-bytes",
};

test("production configuration accepts HTTPS and strong secrets with optional Discord delivery", () => {
  assert.deepEqual(productionConfigErrors(valid), []);
  assert.deepEqual(
    productionConfigErrors({
      ...valid,
      CRON_SECRET: "long-random-test-cron-secret-over-32-bytes",
    }),
    [],
  );
});

test("sample settings and incomplete authentication cannot pass production checks", () => {
  assert.equal(productionConfigErrors({}).length, 3);
  for (const NEXTAUTH_URL of [
    "http://localhost:3000",
    "https://localhost",
    "https://example.com/login",
    "https://example.com/?secret=private",
    "https://user:password@example.com",
  ]) {
    assert.ok(
      productionConfigErrors({ ...valid, NEXTAUTH_URL }).some((error) =>
        error.startsWith("NEXTAUTH_URL"),
      ),
    );
  }
});

test("production configuration rejects insecure databases and weak scheduler secrets without leaking values", () => {
  assert.ok(
    productionConfigErrors({
      ...valid,
      DATABASE_URL: valid.DATABASE_URL.replace("require", "disable"),
    }).some((error) => error.includes("SSL")),
  );
  assert.ok(
    productionConfigErrors({
      ...valid,
      CRON_SECRET: "short-private-secret",
    }).some((error) => error.startsWith("CRON_SECRET")),
  );
  const errors = productionConfigErrors({
    DATABASE_URL: "invalid-private-database",
    NEXTAUTH_URL: "private-origin",
    NEXTAUTH_SECRET: "private-secret",
  }).join(" ");
  for (const secret of [
    "invalid-private-database",
    "private-origin",
    "private-secret",
  ])
    assert.ok(!errors.includes(secret));
});
