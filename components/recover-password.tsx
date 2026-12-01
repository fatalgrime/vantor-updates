"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fade,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { resetWithRecoveryKey } from "@/app/sign-in-actions";
import { unwrap } from "@/lib/action-result";
import {
  resolveSignInEmail,
  updateSignInEmail,
  type SignInEmail,
} from "@/lib/sign-in-email";
import { SignInEmailField } from "./sign-in-email-field";

export function RecoverPassword({
  email,
  open,
  onClose,
  onExited,
  onRecovered,
}: {
  email: SignInEmail;
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  onRecovered: (email: SignInEmail) => void;
}) {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [address, setAddress] = useState(email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [emailError, setEmailError] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const emailInput = String(values.get("email") ?? "");
    const fullAddress = resolveSignInEmail({ ...address, input: emailInput });
    if (!fullAddress) {
      setEmailError(true);
      setError(
        "Enter a valid email username and domain, or use a complete email address.",
      );
      return;
    }
    const password = String(values.get("newPassword") ?? "");
    setBusy(true);
    setError("");
    try {
      if (password !== values.get("confirmPassword"))
        throw new Error("Passwords do not match.");
      await unwrap(
        resetWithRecoveryKey(
          fullAddress,
          String(values.get("key") ?? ""),
          password,
        ),
      );
      form.reset();
      onRecovered(updateSignInEmail(address, emailInput));
      setDone(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to reset your password.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      slots={{ transition: Fade }}
      slotProps={{ transition: { onExited } }}
      transitionDuration={reduceMotion ? 0 : { enter: 200, exit: 160 }}
      fullWidth
      maxWidth="xs"
      aria-labelledby="recover-password-title"
    >
      <DialogTitle id="recover-password-title">Reset your password</DialogTitle>
      {done ? (
        <>
          <DialogContent>
            <Alert severity="success">
              Your password was reset. Sign in with your new password. The
              recovery key has been used.
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} variant="contained">
              Back to sign in
            </Button>
          </DialogActions>
        </>
      ) : (
        <form onSubmit={submit} aria-busy={busy}>
          <DialogContent>
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                Enter your sign-in email and the latest recovery key you saved.
                If you don’t have a key, contact a Vantor Super Administrator.
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <SignInEmailField
                value={address}
                onChange={(value) => {
                  setAddress(value);
                  setEmailError(false);
                  setError("");
                }}
                disabled={busy}
                error={emailError}
              />
              <TextField
                label="Recovery access key"
                name="key"
                type="password"
                autoComplete="off"
                required
                disabled={busy}
                slotProps={{ htmlInput: { maxLength: 100, spellCheck: false } }}
              />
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
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? "Resetting…" : "Reset password"}
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
