"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Link as TextLink,
} from "@mui/material";
import { VisibilityOutlined, VisibilityOffOutlined } from "@mui/icons-material";
import { Brand } from "./shell";
import { RecoverPassword } from "./recover-password";
import { SignInEmailField } from "./sign-in-email-field";
import {
  defaultSignInEmail,
  resolveSignInEmail,
  updateSignInEmail,
  type SignInEmail,
} from "@/lib/sign-in-email";
export function AuthForm({
  configured = true,
  destination,
}: {
  configured?: boolean;
  destination: "/settings" | "/admin";
}) {
  const [email, setEmail] = useState(defaultSignInEmail);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [rememberHelp, setRememberHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [recovery, setRecovery] = useState<{
    open: boolean;
    email: SignInEmail;
  } | null>(null);
  const router = useRouter();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !configured) return;
    const values = new FormData(e.currentTarget);
    const address = resolveSignInEmail({
      ...email,
      input: String(values.get("email") ?? ""),
    });
    if (!address) {
      setEmailError(true);
      setError(
        "Enter a valid email username and domain, or use a complete email address.",
      );
      return;
    }
    setEmailError(false);
    setError("");
    setBusy(true);
    try {
      const result = await signIn("credentials", {
        email: address,
        password: String(values.get("password") ?? ""),
        remember: String(remember),
        redirect: false,
      });
      if (result?.error?.startsWith("Too many attempts"))
        throw new Error(
          "Too many sign-in attempts. Please try again in 15 minutes.",
        );
      if (result?.error === "CredentialsSignin")
        throw new Error(
          "That email address or password is incorrect. Check your email domain and try again.",
        );
      if (result?.error)
        throw new Error("We couldn’t sign you in right now. Please try again.");
      if (!result?.ok) throw new Error("Sign in is temporarily unavailable.");
      // Notify open Preferences tabs after a credentials sign-in without a redirect.
      await getSession().catch(() => null);
      router.replace(destination);
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Sign in is temporarily unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-background">
      <div className="auth-shell">
        <Paper className="auth-card" variant="outlined">
          <header className="auth-heading">
            <Brand />
            <h1>Sign in to Vantor</h1>
            <p>Use your staff account to manage company updates.</p>
          </header>
          <form className="auth-form" onSubmit={submit} aria-busy={busy}>
            {!configured && (
              <Alert severity="info">
                Staff sign-in is available after database and authentication
                setup. See the project README.
              </Alert>
            )}
            {error && <Alert severity="error">{error}</Alert>}
            <SignInEmailField
              value={email}
              onChange={(value) => {
                setEmail(value);
                setEmailError(false);
                setError("");
              }}
              disabled={busy}
              error={emailError}
            />
            <TextField
              label="Password"
              name="password"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              disabled={busy}
              inputProps={{ maxLength: 128 }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      type="button"
                      disabled={busy}
                      onClick={() => setShow(!show)}
                      aria-label={show ? "Hide password" : "Show password"}
                      edge="end"
                    >
                      {show ? (
                        <VisibilityOffOutlined fontSize="small" />
                      ) : (
                        <VisibilityOutlined fontSize="small" />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <div className="auth-form-options">
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={remember}
                    disabled={busy}
                    onChange={(e) => setRemember(e.target.checked)}
                    slotProps={{
                      input: { "aria-describedby": "remember-device-note" },
                    }}
                  />
                }
                label="Remember me"
              />
              <Button
                type="button"
                size="small"
                className="auth-text-button"
                disabled={busy || !configured}
                onClick={(event) => {
                  const form = event.currentTarget.form;
                  const input = form
                    ? String(new FormData(form).get("email") ?? "")
                    : email.input;
                  setRecovery({
                    open: true,
                    email: updateSignInEmail(email, input),
                  });
                }}
                aria-haspopup="dialog"
              >
                Forgot Password?
              </Button>
            </div>
            <p className="auth-remember-note" id="remember-device-note">
              Uncheck “Remember me” if this is a public or shared device.{" "}
              <TextLink
                component="button"
                type="button"
                underline="always"
                onClick={() => setRememberHelp(true)}
                aria-haspopup="dialog"
                aria-controls={
                  rememberHelp ? "remember-help-dialog" : undefined
                }
                sx={{ fontSize: "inherit", verticalAlign: "baseline" }}
              >
                Learn more
              </TextLink>
            </p>
            <Button
              type="submit"
              variant="contained"
              className="auth-submit"
              fullWidth
              disabled={busy || !configured}
              startIcon={
                busy ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
            >
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </Paper>
        <p className="auth-foot">
          Need access or require help? Contact{" "}
          <a href="mailto:updateshelp@vantor.one">updateshelp@vantor.one</a>.
        </p>
      </div>
      <Dialog
        id="remember-help-dialog"
        open={rememberHelp}
        onClose={() => setRememberHelp(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="remember-help-title"
        aria-describedby="remember-help-description"
      >
        <DialogTitle id="remember-help-title">
          Using a shared device?
        </DialogTitle>
        <DialogContent id="remember-help-description">
          <DialogContentText paragraph>
            “Remember me” keeps you signed in for up to 30 days. If you leave it
            unchecked, your session lasts up to one day.
          </DialogContentText>
          <DialogContentText paragraph>
            On a public or shared device, someone using the same browser could
            access your account while your session is active.
          </DialogContentText>
          <DialogContentText>
            Leave “Remember me” unchecked, avoid saving your password, and
            always sign out when you finish. Closing the tab or browser does not
            sign you out.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRememberHelp(false)} autoFocus>
            Got it
          </Button>
        </DialogActions>
      </Dialog>
      {recovery && (
        <RecoverPassword
          open={recovery.open}
          email={recovery.email}
          onRecovered={setEmail}
          onClose={() => {
            setRecovery((current) => current && { ...current, open: false });
            setPassword("");
            setError("");
            setEmailError(false);
          }}
          onExited={() => setRecovery(null)}
        />
      )}
    </div>
  );
}
