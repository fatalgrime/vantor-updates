export const sessionRevocationActions = {
  single: "Account session signed out",
  others: "Other account sessions signed out",
  all: "All account sessions signed out",
} as const;

export function describeDevice(userAgent: string) {
  const ua = userAgent.slice(0, 512);
  const os = /iPad|iPhone|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /CrOS/.test(ua)
          ? "ChromeOS"
          : /Macintosh|Mac OS X/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : null;
  const device =
    /iPad|Tablet/.test(ua) || (os === "Android" && !/Mobile/.test(ua))
      ? "Tablet"
      : /iPhone|iPod|Mobile/.test(ua)
        ? "Phone"
        : os
          ? "Computer"
          : "Unknown device";
  const browser = /Edg(?:e|A|iOS)?\//.test(ua)
    ? "Edge"
    : /OPR\/|OPT\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser\//.test(ua)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS\//.test(ua)
          ? "Firefox"
          : /Chrome\/|CriOS\//.test(ua)
            ? "Chrome"
            : /Version\/.+Safari\//.test(ua)
              ? "Safari"
              : null;
  return { device, browser, os };
}

export function approximateCountry(
  header: string | undefined,
  trusted: boolean,
) {
  return trusted && header && /^[A-Z]{2}$/.test(header) && header !== "XX"
    ? header
    : null;
}

export type SessionSummary = ReturnType<typeof describeDevice> & {
  id: string;
  current: boolean;
  active: boolean;
  status: "active" | "signed_out" | "expired" | "invalidated";
  endedAt: string | null;
  country: string | null;
  createdAt: string;
  lastActiveAt: string;
};
