"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function NavigationProgress({
  active,
  label = "Loading page",
}: {
  active: boolean;
  label?: string;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(false);
    if (!active) return;
    const timer = setTimeout(() => setVisible(true), 120);
    return () => clearTimeout(timer);
  }, [active]);
  if (!active || !visible) return null;
  return createPortal(
    <div className="navigation-progress" role="progressbar" aria-label={label}>
      <span />
    </div>,
    document.body,
  );
}
