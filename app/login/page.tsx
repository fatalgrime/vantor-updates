import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";
export const metadata = {
  title: "Staff sign in",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const destination =
    (await searchParams).returnTo === "settings" ? "/settings" : "/admin";
  if (process.env.DATABASE_URL && (await currentUser())) redirect(destination);
  return (
    <Suspense>
      <AuthForm
        destination={destination}
        configured={!!process.env.DATABASE_URL && !!process.env.NEXTAUTH_SECRET}
      />
    </Suspense>
  );
}
