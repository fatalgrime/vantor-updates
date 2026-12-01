"use client";
import { SiteLink as Link } from "@/components/site-link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";
import { Alert, Paper, Switch, Button } from "@mui/material";
import {
  ArrowForwardRounded,
  DarkModeOutlined,
  ManageAccountsOutlined,
  DevicesOutlined,
} from "@mui/icons-material";
import { useAppearance } from "./providers";
import { accountNameCooldownHours, roleLabels, roles } from "@/lib/policy";
import { SignInOptions } from "./sign-in-options";
import { ManageSessions } from "./manage-sessions";
import { usePreferredNames } from "./preferred-name";
type Account = {
  id: string;
  name: string;
  email: string;
  role: string;
  nextNameChangeAt: number | null;
};

export function Settings({ account }: { account: Account | null }) {
  return (
    <SessionProvider>
      <Preferences account={account} />
    </SessionProvider>
  );
}

function Preferences({ account }: { account: Account | null }) {
  const { dark, toggle } = useAppearance();
  const { names, publish } = usePreferredNames();
  const router = useRouter();
  const { data: session, status } = useSession();
  const sessionEmail = session?.user?.email;
  const accountEmail = account?.email;
  const [dialog, setDialog] = useState<"open" | "closing" | null>(null);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [sessionNotice, setSessionNotice] = useState("");
  const visibleAccount =
    status === "unauthenticated" ||
    (status === "authenticated" && sessionEmail !== accountEmail)
      ? null
      : account;
  const role = roles.find((value) => value === visibleAccount?.role);
  const cooldownMs = accountNameCooldownHours * 60 * 60 * 1000;
  const nameUpdate = visibleAccount && names[visibleAccount.id];
  const latestName =
    nameUpdate &&
    nameUpdate.version + cooldownMs >= (visibleAccount?.nextNameChangeAt ?? 0)
      ? nameUpdate
      : null;
  const accountName = latestName?.name ?? visibleAccount?.name ?? "";

  useEffect(() => {
    if (status === "loading") return;
    if (
      status === "authenticated"
        ? sessionEmail !== accountEmail
        : !!accountEmail
    )
      router.refresh();
  }, [accountEmail, router, sessionEmail, status]);
  return (
    <div className="settings-page">
      <header className="settings-heading">
        <h1>Preferences</h1>
        <p className="page-intro">
          Manage your account and choose how Vantor Updates looks on this
          device.
        </p>
      </header>
      {sessionNotice && (
        <Alert
          severity="success"
          onClose={() => setSessionNotice("")}
          sx={{ mb: 2 }}
        >
          {sessionNotice}
        </Alert>
      )}
      <Paper
        component="section"
        aria-labelledby="account-heading"
        className="settings-card"
        variant="outlined"
      >
        <div className="settings-card-heading">
          <span className="settings-icon">
            <ManageAccountsOutlined fontSize="small" />
          </span>
          <h2 id="account-heading">Your account</h2>
        </div>
        <div className="settings-row">
          {visibleAccount ? (
            <>
              <div className="account-identity">
                <p className="account-name">{accountName}</p>
                <div className="account-meta">
                  <span>{visibleAccount.email}</span>
                  {role && (
                    <span className="account-role">{roleLabels[role]}</span>
                  )}
                </div>
              </div>
              <div className="settings-account-actions">
                <Button
                  onClick={() => setDialog("open")}
                  variant="outlined"
                  aria-haspopup="dialog"
                  endIcon={<ArrowForwardRounded />}
                >
                  Manage Sign-In Options
                </Button>
                <Button
                  onClick={() => setSessionsOpen(true)}
                  variant="outlined"
                  aria-haspopup="dialog"
                  startIcon={<DevicesOutlined />}
                >
                  Manage Sessions
                </Button>
              </div>
            </>
          ) : (
            <>
              <p>You are not signed in.</p>
              <Button
                component={Link}
                href="/login?returnTo=settings"
                variant="contained"
                endIcon={<ArrowForwardRounded />}
              >
                Sign In
              </Button>
            </>
          )}
        </div>
      </Paper>
      <Paper
        component="section"
        aria-labelledby="appearance-heading"
        className="settings-card"
        variant="outlined"
      >
        <div className="settings-card-heading">
          <span className="settings-icon">
            <DarkModeOutlined fontSize="small" />
          </span>
          <h2 id="appearance-heading">Appearance</h2>
        </div>
        <div className="settings-row">
          <div>
            <h3>Dark appearance</h3>
            <p id="appearance-description">
              This preference is saved on this device.
            </p>
          </div>
          <Switch
            checked={dark}
            onChange={toggle}
            slotProps={{
              input: {
                "aria-label": "Dark appearance",
                "aria-describedby": "appearance-description",
              },
            }}
          />
        </div>
      </Paper>
      {dialog && (
        <SignInOptions
          open={dialog === "open" && !!visibleAccount}
          onClose={() => setDialog("closing")}
          onExited={() => setDialog(null)}
          accountName={accountName}
          nextNameChangeAt={
            latestName
              ? latestName.version + cooldownMs
              : (visibleAccount?.nextNameChangeAt ?? null)
          }
          onNameSaved={(name, nextAt) => {
            if (visibleAccount && nextAt !== null)
              publish({
                accountId: visibleAccount.id,
                name,
                version: nextAt - cooldownMs,
              });
          }}
        />
      )}
      {visibleAccount && (
        <ManageSessions
          open={sessionsOpen}
          onClose={() => setSessionsOpen(false)}
          onSignedOut={(message) => {
            setSessionsOpen(false);
            setSessionNotice(message);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
