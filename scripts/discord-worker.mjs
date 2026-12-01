import { config } from "dotenv";
import { setTimeout as delay } from "node:timers/promises";

config({ path: [".env.local", ".env"], quiet: true });
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("Set CRON_SECRET before starting the Discord worker.");
  process.exitCode = 1;
} else {
  const origin =
    process.env.DISCORD_WORKER_ORIGIN ??
    `http://127.0.0.1:${process.env.PORT || 3000}`;
  const endpoint = new URL("/api/cron/discord-logs", origin);
  while (true) {
    let interval = 10_000;
    try {
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${secret}` },
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
      if (response.status === 401) {
        console.error(
          "The Discord worker could not authenticate. Check CRON_SECRET.",
        );
        process.exitCode = 1;
        break;
      }
      if (!response.ok) interval = 30_000;
    } catch {
      interval = 30_000;
    }
    await delay(interval);
  }
}
