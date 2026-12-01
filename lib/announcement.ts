export const announcementTypes = [
  "information",
  "important",
  "warning",
  "maintenance",
  "feature",
] as const;

export const announcementTypeLabels = {
  information: "General information",
  important: "Important notice",
  warning: "Warning",
  maintenance: "Maintenance",
  feature: "New feature",
} as const;

export function announcementType(value: string) {
  return announcementTypes.find((type) => type === value) ?? "information";
}

export function safeAnnouncementLink(value: string) {
  const url = value.trim();
  if (!url || /[\p{White_Space}\p{Cc}\\]/u.test(url)) return null;
  if (/^\/(?!\/)/.test(url)) return url;
  if (!/^https:\/\//i.test(url) || !URL.canParse(url)) return null;
  const parsed = new URL(url);
  return parsed.username || parsed.password ? null : parsed.href;
}

type DismissalIdentity = {
  id: string;
  publishedAt: Date | null;
  dismissalRevision: number;
};
export function announcementDismissal({
  id,
  publishedAt,
  dismissalRevision,
}: DismissalIdentity) {
  const publication = publishedAt?.getTime();
  return {
    key: `vantor:announcement:${id}`,
    version: `${publication}:${dismissalRevision}`,
    oldKey:
      dismissalRevision === 0
        ? `vantor-announcement:${id}:${publication}`
        : null,
  };
}
