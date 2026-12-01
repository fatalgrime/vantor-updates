import { redirect } from "next/navigation";
import { Suspense } from "react";
import { desc, inArray } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { database } from "@/lib/db";
import {
  announcements,
  entries,
  companies,
  users,
  memberships,
} from "@/lib/schema";
import { canConfigureDiscordLogs, canManageAnnouncements } from "@/lib/policy";
import { Admin } from "@/components/admin";
import { SignOut } from "@/components/sign-out";
import { PageLoading } from "@/components/page-loading";
import { SiteLink } from "@/components/site-link";
export const metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function AdminPage() {
  if (!process.env.DATABASE_URL) redirect("/login");
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role === "viewer")
    return (
      <div className="admin-login-needed">
        <h1>Welcome, {u.name}.</h1>
        <p>
          Your account has read-only access. You can explore published updates
          from the overview.
        </p>
        <SiteLink href="/">View updates</SiteLink>
        <SignOut />
      </div>
    );
  return (
    <Suspense fallback={<PageLoading staffPortal />}>
      <StaffWorkspace user={u} />
    </Suspense>
  );
}

async function StaffWorkspace({
  user: u,
}: {
  user: NonNullable<Awaited<ReturnType<typeof currentUser>>>;
}) {
  const db = database();
  const superAdmin = u.role === "super_admin";
  const [cs, es, siteAnnouncements] = await Promise.all([
    db
      .select()
      .from(companies)
      .where(superAdmin ? undefined : inArray(companies.id, u.companyIds)),
    db
      .select()
      .from(entries)
      .where(superAdmin ? undefined : inArray(entries.companyId, u.companyIds))
      .orderBy(desc(entries.updatedAt)),
    canManageAnnouncements(u.role)
      ? db
          .select()
          .from(announcements)
          .orderBy(desc(announcements.updatedAt), desc(announcements.id))
      : Promise.resolve([]),
  ]);
  let staff: {
    id: string;
    name: string;
    email: string;
    role: string;
    active: boolean;
    companyIds: string[];
  }[] = [];
  if (["super_admin", "company_admin"].includes(u.role)) {
    const ms = await db.select().from(memberships);
    const us = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        active: users.active,
      })
      .from(users);
    staff = us
      .map((s) => ({
        ...s,
        companyIds: ms.filter((m) => m.userId === s.id).map((m) => m.companyId),
      }))
      .filter(
        (s) =>
          superAdmin ||
          (["editor", "viewer"].includes(s.role) &&
            s.companyIds.length > 0 &&
            s.companyIds.every((id) => u.companyIds.includes(id))),
      );
  }
  return (
    <Admin
      user={{
        id: u.id,
        name: u.name,
        nameChangedAt: u.nameChangedAt?.getTime() ?? null,
        email: u.email,
        role: u.role,
        companyIds: u.companyIds,
      }}
      companies={cs}
      entries={es}
      announcements={siteAnnouncements}
      discordLogsAvailable={canConfigureDiscordLogs(u)}
      staff={staff}
      loadedAt={Date.now()}
    />
  );
}
