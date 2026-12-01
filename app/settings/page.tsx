import { currentUser } from "@/lib/auth";
import { Settings } from "@/components/settings";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import { accountNameCooldownHours } from "@/lib/policy";
export const metadata = {
  title: "Preferences",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <AccountSettings />
    </Suspense>
  );
}

async function AccountSettings() {
  const u = process.env.DATABASE_URL ? await currentUser() : null;
  return (
    <Settings
      account={
        u
          ? {
              id: u.id,
              name: u.name,
              email: u.email,
              role: u.role,
              nextNameChangeAt: u.nameChangedAt
                ? u.nameChangedAt.getTime() +
                  accountNameCooldownHours * 60 * 60 * 1000
                : null,
            }
          : null
      }
    />
  );
}
