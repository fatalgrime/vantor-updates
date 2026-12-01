export const categories = [
  "New Features",
  "Improvements",
  "Bug Fixes",
  "Maintenance",
  "Announcements",
] as const;
export const accountNameCooldownHours = 7 * 24;
export const roles = [
  "super_admin",
  "company_admin",
  "editor",
  "viewer",
] as const;
export const roleLabels: Record<(typeof roles)[number], string> = {
  super_admin: "Super Administrator",
  company_admin: "Company Administrator",
  editor: "Editor",
  viewer: "Viewer",
};
export const publicationStatusLabels = {
  draft: "Draft",
  published: "Published",
  scheduled: "Scheduled",
} as const;

export function publicationStatusLabel(status: string) {
  return Object.hasOwn(publicationStatusLabels, status)
    ? publicationStatusLabels[status as keyof typeof publicationStatusLabels]
    : status;
}
export function canResetStaffPassword(role: string) {
  return role === "super_admin";
}
export function canManageAnnouncements(role: string) {
  return role === "super_admin";
}
export function canConfigureDiscordLogs(account: {
  role: string;
  email: string;
}) {
  return (
    account.role === "super_admin" &&
    account.email.toLowerCase() === "admin@updates.vantor.group"
  );
}
export function canEdit(role: string, assigned: boolean) {
  return (
    role === "super_admin" ||
    (assigned && ["company_admin", "editor"].includes(role))
  );
}
export function canManage(role: string, assigned: boolean) {
  return role === "super_admin" || (assigned && role === "company_admin");
}
export function isVisible(status: string, date: Date | null, now = new Date()) {
  return ["published", "scheduled"].includes(status) && !!date && date <= now;
}

export function displayStatus(status: string, date: Date | null, now?: Date) {
  return status === "scheduled" && isVisible(status, date, now)
    ? "published"
    : status;
}
