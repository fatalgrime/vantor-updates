import {
  categories,
  publicationStatusLabel,
  publicationStatusLabels,
  roleLabels,
  roles,
} from "./policy";

export const activityFailures = {
  "Save update": "Failed to save update",
  "Delete update": "Failed to delete update",
  "Save company": "Failed to save company",
  "Save staff": "Failed to save staff account",
  "Upload image": "Failed to upload image",
  "Save announcement": "Failed to save site announcement",
  "Remove announcement": "Failed to remove site announcement",
} as const;

export const failureReasons = {
  validation: "The submitted information did not pass validation.",
  rejected:
    "The operation was rejected. Check the form or your access and try again.",
  unexpected:
    "An unexpected server error prevented the operation from completing.",
} as const;

type Detail = { label: string; value: string };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function activityDetails(action: string, snapshot: string | null) {
  let data: Record<string, unknown> = {};
  try {
    if (snapshot) data = record(JSON.parse(snapshot));
  } catch {
    // Older or incomplete records still have their basic activity metadata.
  }

  if (Object.values<string>(activityFailures).includes(action)) {
    const reason = data.reason;
    const detail =
      typeof reason === "string" && Object.hasOwn(failureReasons, reason)
        ? failureReasons[reason as keyof typeof failureReasons]
        : failureReasons.unexpected;
    return { failed: true, details: [{ label: "Reason", value: detail }] };
  }

  const details: Detail[] = [];
  if (["Created entry", "Updated entry", "Deleted entry"].includes(action)) {
    const entry = action === "Deleted entry" ? data : record(data.after);
    if (
      typeof entry.status === "string" &&
      Object.hasOwn(publicationStatusLabels, entry.status)
    ) {
      details.push({
        label: "Publication status",
        value: publicationStatusLabel(entry.status),
      });
    }
    if (categories.includes(entry.category as (typeof categories)[number])) {
      details.push({ label: "Category", value: entry.category as string });
    }
    if (action === "Updated entry") {
      const before = record(data.before);
      const fields = {
        title: "Title",
        summary: "Summary",
        body: "Content",
        category: "Category",
        version: "Version",
        status: "Status",
        publishedAt: "Publication date",
        featured: "Featured",
        pinned: "Pinned",
      };
      const changed = Object.entries(fields)
        .filter(
          ([key]) =>
            Object.hasOwn(before, key) &&
            Object.hasOwn(entry, key) &&
            before[key] !== entry[key],
        )
        .map(([, label]) => label);
      if (changed.length)
        details.push({ label: "Changed fields", value: changed.join(", ") });
    }
  }
  if (["Saved staff account", "Reset staff password"].includes(action)) {
    if (roles.includes(data.role as (typeof roles)[number])) {
      details.push({
        label: "Staff role",
        value: roleLabels[data.role as (typeof roles)[number]],
      });
    }
    if (typeof data.active === "boolean") {
      details.push({
        label: "Account status",
        value: data.active ? "Active" : "Disabled",
      });
    }
  }
  if (
    action === "Saved site announcement" &&
    (data.status === "published" || data.status === "draft")
  ) {
    details.push({
      label: "Publication status",
      value: publicationStatusLabel(data.status),
    });
  }
  return { failed: false, details };
}
