import type { discordPayload } from "./discord-embed";

export function discordWebhook(value: string | undefined) {
  if (!value) return null;
  const url = URL.parse(value.trim());
  if (
    !url ||
    url.origin !== "https://discord.com" ||
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    !/^\/api\/(?:v\d+\/)?webhooks\/\d{17,20}\/[A-Za-z0-9_-]+$/.test(
      url.pathname,
    )
  )
    return null;
  url.pathname = url.pathname.replace(/^\/api\/(?:v\d+\/)?/, "/api/v10/");
  url.searchParams.set("wait", "true");
  return url;
}

function seconds(value: unknown) {
  const parsed =
    typeof value === "number" || typeof value === "string" ? Number(value) : 0;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export async function deliverDiscordLog(
  url: URL,
  payload: ReturnType<typeof discordPayload>,
  request = fetch,
) {
  try {
    const response = await request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    const reset =
      seconds(response.headers.get("X-RateLimit-Reset-After")) ||
      Math.max(
        0,
        seconds(response.headers.get("X-RateLimit-Reset")) - Date.now() / 1000,
      );
    if (response.status === 429) {
      const data = await response.json().catch(() => null);
      const retry = Math.max(
        reset,
        seconds(response.headers.get("Retry-After")),
        seconds(data?.retry_after),
      );
      return {
        state: "limited",
        delayMs: Math.max(2200, Math.ceil((retry || 60) * 1000) + 250),
      } as const;
    }
    await response.body?.cancel().catch(() => {});
    if (!response.ok && response.status < 500)
      return { state: "blocked", delayMs: 0 } as const;
    if (!response.ok)
      return {
        state: "failed",
        delayMs: Math.max(30_000, Math.ceil(reset * 1000) + 250),
      } as const;
    const wait =
      response.headers.get("X-RateLimit-Remaining") === "0"
        ? Math.ceil((reset || 60) * 1000) + 250
        : 0;
    return { state: "sent", delayMs: Math.max(2200, wait) } as const;
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const code =
      cause && typeof cause === "object" && "code" in cause
        ? cause.code
        : undefined;
    if (
      [
        "ENOTFOUND",
        "EAI_AGAIN",
        "ECONNREFUSED",
        "UND_ERR_CONNECT_TIMEOUT",
      ].some((reason) => reason === code)
    )
      return { state: "failed", delayMs: 30_000 } as const;
    return { state: "unknown", delayMs: 30_000 } as const;
  }
}
