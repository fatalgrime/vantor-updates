import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  _request,
  context,
) => {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    context.routePath === "/api/cron/discord-logs"
  )
    return;
  if (
    error &&
    typeof error === "object" &&
    "digest" in error &&
    typeof error.digest === "string" &&
    /^NEXT_(?:REDIRECT|HTTP_ERROR_FALLBACK);/.test(error.digest)
  )
    return;
  const { queueDiscordEvent } = await import("./lib/discord-queue");
  await queueDiscordEvent(
    context.routePath.startsWith("/api/")
      ? "Unexpected API error"
      : "Unexpected application error",
  );
};
