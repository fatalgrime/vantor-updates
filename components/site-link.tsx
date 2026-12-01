"use client";

import { forwardRef, useState, type ComponentPropsWithoutRef } from "react";
import Link, { useLinkStatus } from "next/link";
import { NavigationProgress } from "./navigation-progress";

function LinkPending({ staffPortal }: { staffPortal: boolean }) {
  const { pending } = useLinkStatus();
  return (
    <NavigationProgress
      active={pending}
      label={staffPortal ? "Opening Staff Portal" : "Loading page"}
    />
  );
}

type SiteLinkProps = ComponentPropsWithoutRef<typeof Link> & {
  staffPortal?: boolean;
};

export const SiteLink = forwardRef<HTMLAnchorElement, SiteLinkProps>(
  function SiteLink(
    {
      children,
      staffPortal = false,
      onMouseEnter,
      onFocus,
      onTouchStart,
      prefetch,
      ...props
    },
    ref,
  ) {
    const [intent, setIntent] = useState(false);
    function prepare() {
      const href = props.href;
      if (
        prefetch === false ||
        staffPortal ||
        typeof href !== "string" ||
        !href.startsWith("/") ||
        href.startsWith("//") ||
        /^\/(?:admin|login|settings|api)(?:[/?#]|$)/.test(href)
      )
        return;
      setIntent(true);
    }
    return (
      <Link
        {...props}
        ref={ref}
        prefetch={prefetch ?? intent}
        onMouseEnter={(event) => {
          onMouseEnter?.(event);
          if (!event.defaultPrevented) prepare();
        }}
        onFocus={(event) => {
          onFocus?.(event);
          if (!event.defaultPrevented) prepare();
        }}
        onTouchStart={(event) => {
          onTouchStart?.(event);
          if (!event.defaultPrevented) prepare();
        }}
      >
        {children}
        <LinkPending staffPortal={staffPortal} />
      </Link>
    );
  },
);
