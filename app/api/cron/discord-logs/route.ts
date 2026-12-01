import { createHash, timingSafeEqual } from "node:crypto";
import { drainDiscordLogs } from "@/lib/discord-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization") || "";
  if (!secret || !timingSafeEqual(digest(supplied), digest(`Bearer ${secret}`)))
    return new Response(null, { status: 401 });

  try {
    await drainDiscordLogs();
    return new Response(null, { status: 204 });
  } catch {
    console.error("Discord delivery worker could not process the queue.");
    return new Response(null, { status: 503 });
  }
}
