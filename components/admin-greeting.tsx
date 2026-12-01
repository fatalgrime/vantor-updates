"use client";

import { useEffect, useState } from "react";
import {
  dailyAdminGreeting,
  greetingPeriod,
  localGreetingDay,
  nextLocalMidnight,
  type GreetingPeriod,
} from "@/lib/admin-greeting";
import { usePreferredNames } from "./preferred-name";

export function AdminGreeting({
  accountId,
  username,
  preferredName,
  nameVersion,
}: {
  accountId: string;
  username: string;
  preferredName: string | null;
  nameVersion: number;
}) {
  const { names } = usePreferredNames();
  const update = names[accountId];
  const name =
    (update && update.version >= nameVersion
      ? update.name
      : preferredName
    )?.trim() || username;
  const [greeting, setGreeting] =
    useState<ReturnType<typeof dailyAdminGreeting>>();

  useEffect(() => {
    const storageKey = `vantor-admin-greeting:${accountId}`;
    let timer: number | undefined;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      const day = localGreetingDay(now);
      let period: GreetingPeriod | undefined;
      try {
        const [storedDay, storedPeriod] = (
          localStorage.getItem(storageKey) ?? ""
        ).split(":");
        const saved =
          storedDay === String(day) &&
          (storedPeriod === "morning" ||
            storedPeriod === "afternoon" ||
            storedPeriod === "evening")
            ? storedPeriod
            : undefined;
        period = saved ?? greetingPeriod(now);
        if (!saved) localStorage.setItem(storageKey, `${day}:${period}`);
      } catch {
        // Use a stable greeting that does not depend on storing the time of day.
        period = undefined;
      }
      setGreeting(dailyAdminGreeting(accountId, name, now, period));
      timer = window.setTimeout(
        refresh,
        nextLocalMidnight(now).getTime() - now.getTime(),
      );
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [accountId, name]);

  return (
    <p className="admin-greeting">
      {greeting && (
        <>
          <span aria-hidden="true">{greeting.icon}</span> {greeting.text}
        </>
      )}
    </p>
  );
}
