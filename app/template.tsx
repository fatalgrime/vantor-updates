import { Suspense, type ReactNode } from "react";
import { SiteAnnouncements } from "@/components/site-announcements";

export default function PageTemplate({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense>
        <SiteAnnouncements />
      </Suspense>
      {children}
    </>
  );
}
