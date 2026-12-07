"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fade,
  useMediaQuery,
} from "@mui/material";
import {
  DevicesOutlined,
  LaptopOutlined,
  LogoutOutlined,
  SmartphoneOutlined,
  TabletOutlined,
} from "@mui/icons-material";
import { endSessions, listSessions } from "@/app/session-actions";
import { unwrap } from "@/lib/action-result";
import type { SessionSummary } from "@/lib/session-display";

type Confirmation =
  { scope: "single"; session: SessionSummary } | { scope: "others" | "all" };
const formatDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const countryNames = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});

export function ManageSessions({
  open,
  onClose,
  onSignedOut,
}: {
  open: boolean;
  onClose: () => void;
  onSignedOut: (message: string) => void;
}) {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [items, setItems] = useState<SessionSummary[] | null>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    if (!open) return;
    let ignore = false;
    async function load() {
      setItems(null);
      setLoadError("");
      try {
        const result = await unwrap(listSessions());
        if (!ignore) setItems(result);
      } catch (error) {
        if (!ignore)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load your sessions.",
          );
      }
    }
    void load();
    return () => {
      ignore = true;
    };
  }, [open, attempt]);

  function ask(next: Confirmation) {
    setActionError("");
    setConfirm(next);
  }

  async function revoke() {
    if (!confirm || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const result = await unwrap(
        endSessions(
          confirm.scope === "single"
            ? { scope: "single", id: confirm.session.id }
            : { scope: confirm.scope },
        ),
      );
      const message = result.ended
        ? confirm.scope === "all"
          ? "Signed out of all sessions."
          : confirm.scope === "others"
            ? "Signed out of all other sessions."
            : "Session signed out."
        : "No matching active sessions remain.";
      setConfirm(null);
      if (result.signedOut) {
        await signOut({ redirect: false }).catch(() => {});
        onSignedOut(message);
        return;
      }
      setNotice(message);
      retry((current) => current + 1);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not sign out the selected sessions.",
      );
    } finally {
      setBusy(false);
    }
  }

  const duration = reduceMotion ? 0 : { enter: 200, exit: 160 };
  return (
    <>
      <Dialog
        open={open}
        onClose={busy ? undefined : onClose}
        fullWidth
        maxWidth="sm"
        slots={{ transition: Fade }}
        transitionDuration={duration}
        aria-labelledby="sessions-title"
        slotProps={{ transition: { onExited: () => setNotice("") } }}
      >
        <DialogTitle id="sessions-title">Manage sessions</DialogTitle>
        <DialogContent className="sessions-content">
          <p className="session-muted">
            Review the devices signed in to your account. Locations are
            approximate and reflect where each session started.
          </p>
          {notice && (
            <Alert severity="success" onClose={() => setNotice("")}>
              {notice}
            </Alert>
          )}
          {loadError ? (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  onClick={() => retry((current) => current + 1)}
                >
                  Retry
                </Button>
              }
            >
              {loadError}
            </Alert>
          ) : items === null ? (
            <div className="sessions-loading" role="status">
              <CircularProgress size={18} /> Loading sessions…
            </div>
          ) : items.length === 0 ? (
            <p className="session-muted" role="status">
              There are no active sessions to display.
            </p>
          ) : (
            <ul className="session-list">
              {items.map((item) => {
                const Icon =
                  item.device === "Phone"
                    ? SmartphoneOutlined
                    : item.device === "Tablet"
                      ? TabletOutlined
                      : item.device === "Computer"
                        ? LaptopOutlined
                        : DevicesOutlined;
                return (
                  <li key={item.id} className="session-item">
                    <span className="session-device-icon">
                      <Icon fontSize="small" />
                    </span>
                    <div className="session-details">
                      <div className="session-device-heading">
                        <h3>{item.device}</h3>
                        {item.current && (
                          <Chip
                            label="Current Session"
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                        )}
                        {!item.active && (
                          <Chip
                            label={
                              item.status === "signed_out"
                                ? "Signed out"
                                : item.status === "expired"
                                  ? "Expired"
                                  : "Invalidated"
                            }
                            size="small"
                            variant="outlined"
                          />
                        )}
                      </div>
                      <p className="session-muted">
                        {[item.browser, item.os].filter(Boolean).join(" · ") ||
                          "Browser and operating system unavailable"}
                      </p>
                      <dl>
                        <div>
                          <dt>Location</dt>
                          <dd>
                            {(item.country && countryNames.of(item.country)) ||
                              "Unavailable"}
                          </dd>
                        </div>
                        <div>
                          <dt>Signed in</dt>
                          <dd>
                            <time dateTime={item.createdAt}>
                              {formatDate.format(new Date(item.createdAt))}
                            </time>
                          </dd>
                        </div>
                        <div>
                          <dt>Last active</dt>
                          <dd>
                            <time dateTime={item.lastActiveAt}>
                              {formatDate.format(new Date(item.lastActiveAt))}
                            </time>
                          </dd>
                        </div>
                        {item.endedAt && (
                          <div>
                            <dt>Ended</dt>
                            <dd>
                              <time dateTime={item.endedAt}>
                                {formatDate.format(new Date(item.endedAt))}
                              </time>
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                    <Button
                      size="small"
                      startIcon={<LogoutOutlined />}
                      onClick={() => ask({ scope: "single", session: item })}
                      disabled={!item.active}
                      aria-label={
                        item.current
                          ? "Sign out of this session"
                          : `Sign out of ${item.device} session`
                      }
                    >
                      Sign out
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>
            Close
          </Button>
          <Button
            onClick={() => ask({ scope: "others" })}
            disabled={
              busy || !items?.some((item) => item.active && !item.current)
            }
          >
            Sign Out of All Other Sessions
          </Button>
          <Button
            color="error"
            onClick={() => ask({ scope: "all" })}
            disabled={busy || !items?.some((item) => item.active)}
          >
            Sign Out of All Sessions
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!confirm}
        onClose={busy ? undefined : () => setConfirm(null)}
        fullWidth
        maxWidth="xs"
        slots={{ transition: Fade }}
        transitionDuration={duration}
        aria-labelledby="confirm-session-title"
      >
        <DialogTitle id="confirm-session-title">
          {confirm?.scope === "all"
            ? "Sign out everywhere?"
            : confirm?.scope === "others"
              ? "Sign out of other sessions?"
              : "Sign out of this session?"}
        </DialogTitle>
        <DialogContent>
          <p>
            {confirm?.scope === "all"
              ? "Every device, including this one, will need to sign in again."
              : confirm?.scope === "others"
                ? "Every other device will need to sign in again. You’ll stay signed in here."
                : confirm?.scope === "single" && confirm.session.current
                  ? "You’ll need to sign in again on this device."
                  : "This device will need to sign in again."}
          </p>
          {actionError && <Alert severity="error">{actionError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button autoFocus disabled={busy} onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={revoke}
            startIcon={
              busy ? <CircularProgress size={15} color="inherit" /> : undefined
            }
          >
            {busy ? "Signing out…" : "Confirm sign out"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
