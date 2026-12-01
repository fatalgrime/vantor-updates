import {
  activityDetails,
  activityFailures,
  failureReasons,
} from "./activity-details";
import { sessionRevocationActions } from "./session-display";

// Six bounded event cards fit Discord's combined 6,000-character budget.
export const discordBatchSize = 6;

export const discordSystemActions = [
  "Unexpected application error",
  "Unexpected API error",
  "Account password changed",
  "Account recovered",
  "Recovery key generated",
  "Account display name changed",
] as const;

const severityColors = {
  Information: 0x3b82f6,
  Success: 0x22c55e,
  Warning: 0xeab308,
  Error: 0xef4444,
  "Security alert": 0x8b5cf6,
};
type Severity = keyof typeof severityColors;
type EventFormat = {
  description: string;
  title?: string;
  severity: Severity;
  source: string;
  resource?: string;
  failed?: boolean;
};

const dashboard = (
  description: string,
  resource: string,
  severity: Severity = "Success",
): EventFormat => ({
  description,
  resource,
  severity,
  source: "Staff dashboard",
});
const authentication = (
  description: string,
  severity: Severity = "Security alert",
): EventFormat => ({
  description,
  severity,
  source: "Authentication",
  resource: "Staff account",
});

const eventFormats: Record<string, EventFormat> = {
  "Created entry": {
    ...dashboard(
      "A staff member created a changelog update.",
      "Changelog update",
    ),
    title: "Changelog update created",
  },
  "Updated entry": {
    ...dashboard(
      "A staff member saved changes to a changelog update.",
      "Changelog update",
    ),
    title: "Changelog update edited",
  },
  "Deleted entry": {
    ...dashboard(
      "A staff member removed a changelog update.",
      "Changelog update",
      "Warning",
    ),
    title: "Changelog update deleted",
  },
  "Saved company": dashboard(
    "A staff member saved company settings.",
    "Company",
  ),
  "Saved staff account": dashboard(
    "A staff member saved an account or its access settings.",
    "Staff account",
    "Security alert",
  ),
  "Reset staff password": dashboard(
    "An administrator reset a staff password.",
    "Staff account",
    "Security alert",
  ),
  "Uploaded image": dashboard(
    "A staff member uploaded an image for site content.",
    "Image asset",
    "Information",
  ),
  "Saved site announcement": dashboard(
    "A staff member saved a site announcement.",
    "Site announcement",
  ),
  "Removed site announcement": dashboard(
    "A staff member removed a site announcement.",
    "Site announcement",
    "Warning",
  ),
  "Unexpected application error": {
    description: "An unexpected error interrupted an application request.",
    severity: "Error",
    source: "Server runtime",
    failed: true,
  },
  "Unexpected API error": {
    description: "An unexpected error interrupted an API request.",
    severity: "Error",
    source: "API",
    failed: true,
  },
  "Account password changed": authentication(
    "A staff member changed their account password.",
  ),
  "Account recovered": authentication(
    "A staff account completed password recovery.",
  ),
  "Recovery key generated": authentication(
    "A staff member generated a new recovery access key.",
  ),
  "Account display name changed": authentication(
    "A staff member updated their account display name.",
    "Information",
  ),
  [sessionRevocationActions.single]: authentication(
    "An account session was signed out.",
  ),
  [sessionRevocationActions.others]: authentication(
    "A user signed out of their other sessions.",
  ),
  [sessionRevocationActions.all]: authentication(
    "A user signed out of all their sessions.",
  ),
};
const failedActions = new Set<string>(Object.values(activityFailures));

type DiscordEvent = {
  id: string;
  action: string;
  createdAt: Date;
  actorName?: string | null;
  actorEmail?: string | null;
  actorId?: string | null;
  entityId?: string | null;
  companyId?: string | null;
  snapshot?: string | null;
};

function safeId(value: string | null | undefined) {
  return value && /^[a-z0-9-]{1,64}$/i.test(value) ? value : undefined;
}

function safeName(value: string | null | undefined) {
  const name = value?.trim();
  return name &&
    /^[\p{L}\p{M} .’'-]{1,64}$/u.test(name) &&
    !/\S{33}/u.test(name)
    ? name
    : undefined;
}

function accountAddress(value: string | null | undefined) {
  return value &&
    /^[a-z0-9][a-z0-9.+_-]{0,63}@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value) &&
    value.length <= 160 &&
    !/^vrk_/i.test(value)
    ? value
    : undefined;
}

export function discordBrandIcon(origin: string | undefined) {
  if (!origin) return undefined;
  const url = URL.parse(origin);
  if (url?.protocol !== "https:" || url.username || url.password)
    return undefined;
  return new URL("/brand/vantor.png", url.origin).toString();
}

export function discordPayload(
  events: DiscordEvent[],
  {
    includeEmails = false,
    iconUrl,
  }: { includeEmails?: boolean; iconUrl?: string } = {},
) {
  const embeds = events.slice(0, discordBatchSize).flatMap((event) => {
    const known = Object.hasOwn(eventFormats, event.action)
      ? eventFormats[event.action]
      : undefined;
    const failedAudit = failedActions.has(event.action);
    if (!known && !failedAudit) return [];

    const details = activityDetails(event.action, event.snapshot ?? null);
    const failed = failedAudit || known?.failed;
    const scheduled =
      !failed &&
      details.details.some(
        ({ label, value }) =>
          label === "Publication status" && value === "Scheduled",
      );
    const expectedFailure =
      failedAudit &&
      details.details.some(
        ({ label, value }) =>
          label === "Reason" &&
          (value === failureReasons.validation ||
            value === failureReasons.rejected),
      );
    const severity = failedAudit
      ? expectedFailure
        ? "Warning"
        : "Error"
      : known!.severity;
    const description = scheduled
      ? "A staff member saved a changelog update for future publication."
      : (known?.description ??
        "The attempted dashboard action did not complete.");

    const email = accountAddress(event.actorEmail);
    const username = email?.split("@")[0];
    const name = safeName(event.actorName);
    const timestamp = Math.floor(event.createdAt.getTime() / 1000);
    const fields = [
      { name: "Severity", value: severity, inline: true },
      {
        name: "Status",
        value: failed
          ? "Failed"
          : scheduled
            ? "Pending publication"
            : "Successful",
        inline: true,
      },
      {
        name: "Source",
        value: known?.source ?? "Staff dashboard",
        inline: true,
      },
      {
        name: "Performed by",
        value:
          name ??
          (event.actorId
            ? "Staff account"
            : known?.failed
              ? "System"
              : "Unavailable"),
        inline: true,
      },
      { name: "Username", value: username ?? "Unavailable", inline: true },
      ...(includeEmails && email
        ? [{ name: "Email address", value: email, inline: true }]
        : []),
      { name: "Timestamp", value: `<t:${timestamp}:F>`, inline: false },
    ];
    const resourceId = safeId(event.entityId);
    const companyId = safeId(event.companyId);
    const context = [
      ...(known?.resource
        ? [
            `Resource · ${known.resource}${resourceId ? ` (${resourceId})` : ""}`,
          ]
        : []),
      ...(companyId ? [`Company ID · ${companyId}`] : []),
      ...details.details.map(({ label, value }) => `${label} · ${value}`),
    ];
    if (context.length)
      fields.push({
        name: "Additional details",
        value: context.join("\n").slice(0, 230),
        inline: false,
      });
    fields.push({
      name: "Event ID",
      value: safeId(event.id) ?? "Unavailable",
      inline: false,
    });
    return [
      {
        title: scheduled
          ? "Changelog update scheduled"
          : (known?.title ?? event.action),
        description,
        color: severityColors[severity],
        fields,
        timestamp: event.createdAt.toISOString(),
        footer: {
          text: "Vantor Updates · Activity Log",
          ...(iconUrl ? { icon_url: iconUrl } : {}),
        },
      },
    ];
  });
  return {
    username: "Vantor Updates",
    ...(iconUrl ? { avatar_url: iconUrl } : {}),
    allowed_mentions: { parse: [] },
    embeds,
  };
}
