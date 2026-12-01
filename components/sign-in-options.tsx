"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fade,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { ContentCopyRounded } from "@mui/icons-material";
import {
  changeOwnName,
  changeOwnPassword,
  generateRecoveryKey,
  recoveryKeyStatus,
} from "@/app/sign-in-actions";
import { unwrap } from "@/lib/action-result";

export function SignInOptions({
  open,
  onClose,
  onExited,
  accountName,
  nextNameChangeAt,
  onNameSaved,
}: {
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  accountName: string;
  nextNameChangeAt: number | null;
  onNameSaved: (name: string, nextAt: number | null) => void;
}) {
  const router = useRouter();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [tab, setTab] = useState<"account" | "password" | "recovery">(
    "account",
  );
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(accountName);
  const [nameUpdate, setNameUpdate] = useState<{
    name: string;
    nextAt: number | null;
  }>();
  const [nameSaved, setNameSaved] = useState(false);
  const [keyInfo, setKeyInfo] = useState<{
    hasKey: boolean;
    nextAt: number | null;
  }>();
  const [now, setNow] = useState(Date.now);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [copied, setCopied] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  useEffect(() => {
    if (tab !== "recovery" || keyInfo) return;
    let cancelled = false;
    unwrap(recoveryKeyStatus()).then(
      (info) => {
        if (!cancelled) {
          setKeyInfo(info);
          setNow(Date.now());
        }
      },
      () => {
        if (!cancelled)
          setStatusError(
            "Recovery key status is unavailable. You can still try to generate a key.",
          );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [tab, keyInfo]);

  const currentName = nameUpdate?.name ?? accountName;
  const nextNameAt = nameUpdate ? nameUpdate.nextAt : nextNameChangeAt;
  const nextAt = tab === "account" ? nextNameAt : keyInfo?.nextAt;
  const coolingDown = nextAt != null && nextAt > now;

  useEffect(() => {
    if (!nextAt || nextAt <= now) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(0, nextAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [nextAt, now]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (tab !== "password" && coolingDown)) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const current = String(values.get("currentPassword") ?? "");
    const password = String(values.get("newPassword") ?? "");
    setBusy(true);
    setError("");
    setNameSaved(false);
    try {
      if (tab === "account") {
        const result = await unwrap(
          changeOwnName(String(values.get("accountName") ?? "")),
        );
        setNameUpdate(result);
        setName(result.name);
        setNow(Date.now());
        setNameSaved(result.changed);
        onNameSaved(result.name, result.nextAt);
        if (!result.changed && result.name !== accountName) router.refresh();
      } else if (tab === "recovery") {
        const result = await unwrap(generateRecoveryKey());
        setKey(result.key);
        setKeyInfo({ hasKey: true, nextAt: result.nextAt });
        setNow(Date.now());
        setCopied(false);
        setStatusError("");
        form.reset();
      } else {
        if (password !== values.get("confirmPassword"))
          throw new Error("Passwords do not match.");
        await unwrap(changeOwnPassword(current, password));
        form.reset();
        setPasswordChanged(true);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to complete the request.",
      );
      if (tab === "recovery") {
        // Another tab may have generated a key while this dialog was open.
        try {
          setKeyInfo(await unwrap(recoveryKeyStatus()));
          setNow(Date.now());
        } catch {
          /* Keep the original error. */
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
      setError("");
    } catch {
      setError(
        "Clipboard access is unavailable. Select and copy the key manually.",
      );
    }
  }

  async function finishPasswordChange() {
    onClose();
    try {
      await signOut({ redirect: false });
    } catch {
      // The server has already invalidated the previous session.
    } finally {
      router.replace("/login?returnTo=settings");
      router.refresh();
    }
  }

  return (
    <Dialog
      open={open}
      onClose={
        busy ? undefined : passwordChanged ? finishPasswordChange : onClose
      }
      slots={{ transition: Fade }}
      slotProps={{ transition: { onExited } }}
      transitionDuration={reduceMotion ? 0 : { enter: 200, exit: 160 }}
      fullWidth
      maxWidth="xs"
      aria-labelledby="sign-in-options-title"
    >
      <DialogTitle id="sign-in-options-title">
        Manage Sign-In Options
      </DialogTitle>
      {passwordChanged ? (
        <>
          <DialogContent>
            <Alert severity="success">
              Password changed. Sign in again with your new password.
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={finishPasswordChange} variant="contained">
              Sign in
            </Button>
          </DialogActions>
        </>
      ) : (
        <form key={tab} onSubmit={submit}>
          <DialogContent>
            <Tabs
              value={tab}
              onChange={(_, value) => {
                setTab(value);
                setKey("");
                setCopied(false);
                setError("");
                setStatusError("");
                setNameSaved(false);
                setNow(Date.now());
              }}
              aria-label="Sign-in options"
              variant="scrollable"
              sx={{
                mb: 2,
                borderBottom: 1,
                borderColor: "divider",
                "& .MuiTab-root": { minWidth: 0, px: { xs: 1, sm: 2 } },
              }}
            >
              <Tab
                label="Account"
                value="account"
                disabled={busy}
                id="sign-in-account-tab"
                aria-controls="sign-in-options-panel"
              />
              <Tab
                label="Password"
                value="password"
                disabled={busy}
                id="sign-in-password-tab"
                aria-controls="sign-in-options-panel"
              />
              <Tab
                label="Recovery key"
                value="recovery"
                disabled={busy}
                id="sign-in-recovery-tab"
                aria-controls="sign-in-options-panel"
              />
            </Tabs>
            <Stack
              spacing={2}
              id="sign-in-options-panel"
              role="tabpanel"
              aria-labelledby={`sign-in-${tab}-tab`}
            >
              {error && <Alert severity="error">{error}</Alert>}
              {statusError && <Alert severity="warning">{statusError}</Alert>}
              {tab === "account" && (
                <>
                  {nameSaved && (
                    <Alert severity="success">Preferred name updated.</Alert>
                  )}
                  <TextField
                    label="Preferred name"
                    name="accountName"
                    autoComplete="name"
                    value={name}
                    required
                    disabled={busy || coolingDown}
                    onChange={(event) => setName(event.target.value)}
                    helperText="This name appears in your dashboard greeting. You can change it once every 7 days."
                    slotProps={{ htmlInput: { minLength: 2, maxLength: 100 } }}
                  />
                  {coolingDown && nextAt && (
                    <Alert severity="info">
                      You can change your name again after{" "}
                      {new Date(nextAt).toLocaleString()}.
                    </Alert>
                  )}
                </>
              )}
              {tab === "recovery" && (
                <>
                  <Typography variant="body2" color="text.secondary">
                    Store your key securely. It can reset your password without
                    email and can only be viewed when generated. A new key
                    replaces the previous one. You can generate a key once every
                    24 hours.
                  </Typography>
                  {keyInfo && !key && (
                    <Typography variant="body2">
                      {keyInfo.hasKey
                        ? "A recovery key is active."
                        : "No recovery key is active."}
                    </Typography>
                  )}
                  {coolingDown && (
                    <Alert severity="info">
                      You can generate another key after{" "}
                      {new Date(nextAt!).toLocaleString()}.
                    </Alert>
                  )}
                  {key && (
                    <>
                      <TextField
                        label="Recovery access key"
                        value={key}
                        multiline
                        minRows={2}
                        slotProps={{
                          input: { readOnly: true },
                          htmlInput: { spellCheck: false },
                        }}
                      />
                      <Button
                        onClick={copyKey}
                        startIcon={<ContentCopyRounded />}
                        sx={{ alignSelf: "flex-start" }}
                      >
                        {copied ? "Copied" : "Copy key"}
                      </Button>
                    </>
                  )}
                </>
              )}
              {tab === "password" && (
                <TextField
                  label="Current password"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={busy}
                />
              )}
              {tab === "password" && (
                <>
                  <TextField
                    label="New password"
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={busy}
                    helperText="At least 12 characters."
                    slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }}
                  />
                  <TextField
                    label="Confirm new password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={busy}
                  />
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} disabled={busy}>
              Close
            </Button>
            {(tab !== "recovery" || !coolingDown) && (
              <Button
                type="submit"
                variant="contained"
                disabled={
                  busy ||
                  (tab === "account" &&
                    (coolingDown ||
                      !name.trim() ||
                      name.trim() === currentName)) ||
                  (tab === "recovery" && !keyInfo && !statusError)
                }
              >
                {busy
                  ? "Saving…"
                  : tab === "password"
                    ? "Change password"
                    : tab === "account"
                      ? "Save name"
                      : "Generate key"}
              </Button>
            )}
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
