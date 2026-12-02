"use client";

import { useEffect, useState } from "react";
import { SiteLink as Link } from "./site-link";

const noticeKey = "vantor-cookie-notice-seen-v1";

export function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(noticeKey) === "true") return;
    } catch {
      // Show the notice if browser storage is unavailable.
    }

    setVisible(true);
  }, []);

  if (!visible) return null;

  function dismiss() {
    try {
      localStorage.setItem(noticeKey, "true");
    } catch {
      // The notice can still be dismissed for this visit.
    }
    setVisible(false);
  }

  return (
    <aside className="cookie-notice" aria-label="Cookie notice">
      <p>
        We use essential sign-in cookies and browser storage for site
        preferences. See our <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <button type="button" onClick={dismiss}>
        Got it
      </button>
    </aside>
  );
}
