"use client";

import { useEffect, useState } from "react";
import {
  ArrowForwardRounded,
  BuildOutlined,
  CloseRounded,
  InfoOutlined,
  NewReleasesOutlined,
  StarOutline,
  WarningAmberRounded,
} from "@mui/icons-material";
import { Button, IconButton } from "@mui/material";
import {
  announcementDismissal,
  announcementType,
  announcementTypeLabels,
  safeAnnouncementLink,
} from "@/lib/announcement";
import type { Announcement } from "@/lib/schema";

type Banner = Pick<
  Announcement,
  | "id"
  | "title"
  | "message"
  | "dismissible"
  | "publishedAt"
  | "dismissalRevision"
  | "type"
  | "linkLabel"
  | "linkUrl"
>;

const icons = {
  information: InfoOutlined,
  important: NewReleasesOutlined,
  warning: WarningAmberRounded,
  maintenance: BuildOutlined,
  feature: StarOutline,
};

export function AnnouncementBanners({ items }: { items: Banner[] }) {
  const [dismissed, setDismissed] = useState<Record<string, string>>({});
  const [dismissalsLoaded, setDismissalsLoaded] = useState(false);

  useEffect(() => {
    function readDismissals() {
      try {
        const stored: Record<string, string> = {};
        for (const item of items) {
          if (!item.dismissible) continue;
          const { key, version, oldKey } = announcementDismissal(item);
          if (
            localStorage.getItem(key) === version ||
            (oldKey && localStorage.getItem(oldKey) === "1")
          )
            stored[key] = version;
        }
        setDismissed(stored);
      } catch {
        // The visitor can still dismiss announcements for this visit.
      }
      setDismissalsLoaded(true);
    }
    readDismissals();
    window.addEventListener("storage", readDismissals);
    return () => window.removeEventListener("storage", readDismissals);
  }, [items]);

  // Browser storage is unavailable during server rendering. Wait before mounting
  // dismissible banners so a previously dismissed banner cannot flash on screen.
  const visible = items.filter((item) => {
    if (!item.dismissible) return true;
    const { key, version } = announcementDismissal(item);
    return dismissalsLoaded && dismissed[key] !== version;
  });
  if (!visible.length) return null;

  return (
    <aside
      className="site-announcements page-container"
      aria-label="Site announcements"
    >
      <ul>
        {visible.map((item) => {
          const { key, version } = announcementDismissal(item);
          const type = announcementType(item.type);
          const Icon = icons[type];
          const link =
            item.linkUrl && item.linkLabel
              ? safeAnnouncementLink(item.linkUrl)
              : null;
          return (
            <li key={item.id}>
              <div className={`announcement-banner announcement-${type}`}>
                <span className="announcement-symbol">
                  <Icon fontSize="small" />
                </span>
                <div className="announcement-copy">
                  <h2 tabIndex={-1}>
                    <span className="sr-only">
                      {announcementTypeLabels[type]}.{" "}
                    </span>
                    {item.title}
                  </h2>
                  <p>{item.message}</p>
                  {link && (
                    <Button
                      size="small"
                      href={link}
                      endIcon={<ArrowForwardRounded />}
                    >
                      {item.linkLabel}
                    </Button>
                  )}
                </div>
                {item.dismissible && (
                  <IconButton
                    className="announcement-dismiss"
                    size="small"
                    aria-label={`Dismiss announcement: ${item.title}`}
                    onClick={(event) => {
                      const next = event.currentTarget
                        .closest("li")
                        ?.nextElementSibling?.querySelector<HTMLElement>("h2");
                      (next ?? document.getElementById("main"))?.focus({
                        preventScroll: true,
                      });
                      setDismissed((current) => ({
                        ...current,
                        [key]: version,
                      }));
                      try {
                        localStorage.setItem(key, version);
                      } catch {}
                    }}
                  >
                    <CloseRounded fontSize="small" />
                  </IconButton>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
