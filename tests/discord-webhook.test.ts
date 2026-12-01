import assert from "node:assert/strict";
import { test } from "node:test";
import { canConfigureDiscordLogs } from "../lib/policy";
import { openDiscordSecret, sealDiscordSecret } from "../lib/discord-secret";
import {
  discordBatchSize,
  discordBrandIcon,
  discordPayload,
} from "../lib/discord-embed";
import { deliverDiscordLog, discordWebhook } from "../lib/discord-webhook";

const url = discordWebhook(
  "https://discord.com/api/webhooks/123456789012345678/test-token",
)!;

test("restricts Discord settings to the designated administrator account", () => {
  assert.equal(
    canConfigureDiscordLogs({
      email: "admin@updates.vantor.group",
      role: "super_admin",
    }),
    true,
  );
  assert.equal(
    canConfigureDiscordLogs({
      email: "other@updates.vantor.group",
      role: "super_admin",
    }),
    false,
  );
  assert.equal(
    canConfigureDiscordLogs({
      email: "admin@updates.vantor.group",
      role: "company_admin",
    }),
    false,
  );
});

test("encrypts webhook URLs with a unique nonce and authenticates the ciphertext", () => {
  const sealed = sealDiscordSecret(url.toString(), "test-encryption-secret");
  assert.doesNotMatch(sealed, /discord|test-token/);
  assert.notEqual(
    sealed,
    sealDiscordSecret(url.toString(), "test-encryption-secret"),
  );
  assert.equal(
    openDiscordSecret(sealed, "test-encryption-secret"),
    url.toString(),
  );
  assert.throws(() => openDiscordSecret(sealed, "different-secret"));
});

test("keeps repeated actions individually traceable and distinguishes uncertain delivery", async () => {
  const createdAt = new Date("2026-11-29T16:00:00Z");
  const payload = discordPayload([
    { id: "first", action: "Saved company", createdAt },
    { id: "second", action: "Saved company", createdAt },
  ]);
  assert.deepEqual(
    payload.embeds.map(
      (embed) => embed.fields.find(({ name }) => name === "Event ID")?.value,
    ),
    ["first", "second"],
  );
  assert.equal(
    (
      await deliverDiscordLog(url, payload, async () => {
        throw new TypeError("timeout");
      })
    ).state,
    "unknown",
  );
  assert.equal(
    (
      await deliverDiscordLog(url, payload, async () => {
        throw new Error("connection failed", {
          cause: { code: "ECONNREFUSED" },
        });
      })
    ).state,
    "failed",
  );
});

test("normalizes a Discord webhook and rejects other destinations and overrides", () => {
  assert.equal(url.origin, "https://discord.com");
  assert.equal(url.pathname, "/api/v10/webhooks/123456789012345678/test-token");
  assert.equal(url.searchParams.get("wait"), "true");
  assert.equal(
    discordWebhook(
      "https://discord.com.example.com/api/webhooks/123456789012345678/test-token",
    ),
    null,
  );
  assert.equal(
    discordWebhook(
      "https://discord.com/api/webhooks/123456789012345678/test-token?thread_id=1",
    ),
    null,
  );
});

test("embeds only allowlisted audit actions and disables mentions", () => {
  const createdAt = new Date("2026-11-26T00:00:00Z");
  const internal = {
    id: "fixture",
    action: "Updated entry",
    createdAt,
    snapshot: JSON.stringify({
      after: { password: "private", title: "secret title" },
    }),
    actor: "secret@example.com",
  };
  const payload = discordPayload([
    internal,
    { id: "unknown", createdAt, action: "@everyone private" },
  ]);
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.equal(payload.embeds.length, 1);
  assert.equal(payload.embeds[0].title, "Changelog update edited");
  assert.doesNotMatch(JSON.stringify(payload), /private|secret|@everyone/);
});

test("formats event context, severity, timestamps, and opt-in staff emails", () => {
  const createdAt = new Date("2026-11-29T16:00:00.123Z");
  const event = {
    id: "audit-123",
    action: "Created entry",
    createdAt,
    actorName: "Maya Jensen",
    actorEmail: "maya@vantor.group",
    actorId: "maya",
    entityId: "resource-123",
    snapshot: JSON.stringify({
      after: {
        status: "scheduled",
        category: "Improvements",
        body: "private text",
      },
    }),
  };
  const defaultEmbed = discordPayload([event]).embeds[0];
  const field = (name: string) =>
    defaultEmbed.fields.find((item) => item.name === name)?.value;
  assert.equal(defaultEmbed.title, "Changelog update scheduled");
  assert.equal(field("Performed by"), "Maya Jensen");
  assert.equal(field("Username"), "maya");
  assert.equal(field("Source"), "Staff dashboard");
  assert.equal(field("Status"), "Pending publication");
  assert.equal(
    field("Timestamp"),
    `<t:${Math.floor(createdAt.getTime() / 1000)}:F>`,
  );
  assert.equal(defaultEmbed.timestamp, createdAt.toISOString());
  assert.match(
    field("Additional details") ?? "",
    /resource-123[\s\S]*Scheduled/,
  );
  assert.equal(field("Email address"), undefined);
  assert.doesNotMatch(JSON.stringify(defaultEmbed), /private text|maya@/);
  const iconUrl = discordBrandIcon("https://updates.vantor.group");
  const enabled = discordPayload([event], { includeEmails: true, iconUrl });
  assert.equal(
    enabled.avatar_url,
    "https://updates.vantor.group/brand/vantor.png",
  );
  assert.equal(enabled.embeds[0].footer.icon_url, enabled.avatar_url);
  assert.equal(
    enabled.embeds[0].fields.find(({ name }) => name === "Email address")
      ?.value,
    event.actorEmail,
  );
});

test("gives failures, alerts, and informational events different visual severities", () => {
  const createdAt = new Date();
  const embeds = discordPayload([
    {
      id: "warn",
      action: "Failed to save update",
      snapshot: '{"reason":"validation"}',
      createdAt,
    },
    { id: "error", action: "Unexpected API error", createdAt },
    { id: "info", action: "Uploaded image", createdAt },
    { id: "success", action: "Saved company", createdAt },
    {
      id: "security",
      action: "Account recovered",
      createdAt,
      actorName: "https://discord.com/api/webhooks/unsafe",
    },
  ]).embeds;
  assert.deepEqual(
    embeds.map(({ color }) => color),
    [0xeab308, 0xef4444, 0x3b82f6, 0x22c55e, 0x8b5cf6],
  );
  assert.doesNotMatch(JSON.stringify(embeds), /webhooks\/unsafe/);
});

test("batches detailed events within Discord's combined embed budget", () => {
  const events = Array.from({ length: 12 }, (_, index) => ({
    id: `event-${index}`,
    action: "Updated entry",
    createdAt: new Date(),
    actorName: "A".repeat(31) + " " + "B".repeat(32),
    actorEmail: `${"c".repeat(64)}@${"d".repeat(91)}.com`,
    entityId: "r".repeat(64),
    companyId: "c".repeat(64),
    snapshot: JSON.stringify({
      before: { title: "previous" },
      after: {
        title: "changed",
        status: "scheduled",
        category: "Improvements",
      },
    }),
  }));
  const { embeds } = discordPayload(events, { includeEmails: true });
  assert.equal(embeds.length, discordBatchSize);
  const total = embeds.reduce(
    (sum, embed) =>
      sum +
      embed.title.length +
      embed.description.length +
      embed.footer.text.length +
      embed.fields.reduce(
        (fields, field) => fields + field.name.length + field.value.length,
        0,
      ),
    0,
  );
  assert.ok(total <= 6000);
});

test("honors the longer rate-limit hint and does not retry within the request", async () => {
  let calls = 0;
  const result = await deliverDiscordLog(url, discordPayload([]), async () => {
    calls++;
    return Response.json(
      { retry_after: 8.5 },
      { status: 429, headers: { "Retry-After": "7" } },
    );
  });
  assert.deepEqual(result, { state: "limited", delayMs: 8750 });
  assert.equal(calls, 1);
});

test("waits for an exhausted bucket and blocks removed webhooks", async () => {
  const success = await deliverDiscordLog(
    url,
    discordPayload([]),
    async () =>
      new Response(null, {
        status: 204,
        headers: {
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset-After": "3.125",
        },
      }),
  );
  assert.deepEqual(success, { state: "sent", delayMs: 3375 });
  assert.equal(
    (
      await deliverDiscordLog(
        url,
        discordPayload([]),
        async () => new Response(null, { status: 404 }),
      )
    ).state,
    "blocked",
  );
});
