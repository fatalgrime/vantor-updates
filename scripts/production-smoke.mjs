import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

// Use an available loopback port and sample content, never the configured database.
const reservation = createServer();
reservation.listen(0, "127.0.0.1");
await once(reservation, "listening");
const { port } = reservation.address();
await new Promise((resolve) => reservation.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const require = createRequire(import.meta.url);
const server = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: {
      ...process.env,
      DATABASE_URL: "",
      NEXTAUTH_URL: origin,
      CRON_SECRET: "",
      NODE_ENV: "production",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let output = "";
let startError;
server.on("error", (error) => {
  startError = error;
});
for (const stream of [server.stdout, server.stderr]) {
  stream.on("data", (chunk) => {
    output = (output + chunk).slice(-8000);
  });
}
try {
  let ready = false;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (startError) throw startError;
    if (server.exitCode !== null)
      throw new Error(`Production server exited (${server.exitCode}).`);
    try {
      const response = await fetch(origin, {
        signal: AbortSignal.timeout(2000),
      });
      await response.arrayBuffer();
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* Server is still starting. */
    }
    await delay(250);
  }
  if (!ready)
    throw new Error(
      "Production server did not become ready within 60 seconds.",
    );
  const smoke = spawn(
    process.execPath,
    [fileURLToPath(new URL("./smoke.mjs", import.meta.url))],
    {
      env: { ...process.env, SMOKE_ORIGIN: origin },
      stdio: "inherit",
    },
  );
  const exit = once(smoke, "exit");
  smoke.on("error", () => {});
  const [code] = await exit;
  if (code !== 0) throw new Error("Production smoke checks failed.");
} catch (error) {
  console.error(error.message);
  console.error(output);
  process.exitCode = 1;
} finally {
  if (server.pid && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    if (server.kill()) await stopped;
  }
}
