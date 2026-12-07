"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { DeleteOutline, RefreshRounded } from "@mui/icons-material";
import {
  readDiscordLogs,
  removeDiscordWebhook,
  saveDiscordWebhook,
} from "@/app/discord-actions";
import { unwrap } from "@/lib/action-result";

type Status = Extract<
  Awaited<ReturnType<typeof readDiscordLogs>>,
  { ok: true }
>["value"];
const dateLabel = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "medium",
});
const deliveryErrors: Record<string, string> = {
  rate_limited:
    "Discord asked the worker to wait. Delivery will retry automatically.",
  unavailable: "Discord was unavailable. Delivery will retry automatically.",
  uncertain:
    "Delivery could not be confirmed. The worker skipped retrying that batch to avoid posting it twice.",
  blocked: "Discord rejected the webhook. Update the URL to resume delivery.",
  invalid_secret:
    "The saved webhook could not be decrypted. Enter the URL again.",
};

export function DiscordLogsPanel({
  onSaved,
}: {
  onSaved: (message: string, type?: "deletion" | "editing" | "success") => void;
}) {
  const [status, setStatus] = useState<Status>();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function refresh() {
    setStatus(await unwrap(readDiscordLogs()));
  }

  useEffect(() => {
    refresh().catch((cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : "Discord settings are unavailable.",
      ),
    );
  }, []);

  async function run(operation?: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await operation?.();
      await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Discord settings are unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      await unwrap(saveDiscordWebhook(url));
      setUrl("");
      onSaved(
        "Discord webhook saved.",
        status?.configured ? "editing" : "success",
      );
    });
  }

  return (
    <>
      <div className="admin-section-header">
        <div>
          <h2>Discord logs</h2>
          <p className="admin-announcements-intro">
            Send activity summaries to a Discord channel automatically.
          </p>
        </div>
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshRounded />}
          disabled={busy}
          onClick={() => run()}
        >
          Refresh status
        </Button>
      </div>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {!status && !error && <p role="status">Loading Discord settings…</p>}
      {status && (
        <div className="discord-settings">
          <section
            aria-labelledby="discord-delivery-heading"
            className="discord-status"
          >
            <h3 id="discord-delivery-heading">Delivery status</h3>
            <dl>
              <div>
                <dt>Webhook</dt>
                <dd>
                  {status.configured
                    ? status.blocked
                      ? "Needs attention"
                      : "Configured"
                    : "Not configured"}
                </dd>
              </div>
              <div>
                <dt>Queued events</dt>
                <dd>{status.pending.toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt>Last delivery</dt>
                <dd>
                  {status.lastDeliveredAt
                    ? dateLabel.format(status.lastDeliveredAt)
                    : "No confirmed delivery"}
                </dd>
              </div>
              {status.uncertainCount > 0 && (
                <div>
                  <dt>Unconfirmed events</dt>
                  <dd>{status.uncertainCount.toLocaleString("en-US")}</dd>
                </div>
              )}
            </dl>
            {!status.workerAvailable && (
              <Alert severity="warning">
                Automatic delivery requires a scheduled worker and a server-side
                CRON_SECRET.
              </Alert>
            )}
            {status.lastError && (
              <Alert severity={status.blocked ? "error" : "warning"}>
                {deliveryErrors[status.lastError] ??
                  "Discord delivery needs attention."}
                {status.lastErrorAt &&
                  ` Last error: ${dateLabel.format(status.lastErrorAt)}.`}
                {!status.blocked &&
                  status.nextAt &&
                  status.nextAt > new Date() &&
                  ` Next attempt after ${dateLabel.format(status.nextAt)}.`}
              </Alert>
            )}
          </section>
          <form
            className="discord-configuration"
            onSubmit={submit}
            aria-busy={busy}
          >
            <TextField
              label={
                status.configured
                  ? "Replacement webhook URL"
                  : "Discord webhook URL"
              }
              type="password"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              autoComplete="new-password"
              required
              disabled={busy}
              slotProps={{ htmlInput: { maxLength: 512, spellCheck: false } }}
              helperText="The saved URL is encrypted and hidden."
            />
            <div className="discord-log-actions">
              {status.configured && (
                <Button
                  color="error"
                  startIcon={<DeleteOutline />}
                  disabled={busy}
                  onClick={() => setConfirmRemove(true)}
                >
                  Remove webhook
                </Button>
              )}
              <Button
                type="submit"
                variant="contained"
                disabled={busy || !url.trim()}
              >
                {status.configured ? "Update webhook" : "Save webhook"}
              </Button>
            </div>
          </form>
        </div>
      )}
      <Dialog
        open={confirmRemove}
        onClose={() => !busy && setConfirmRemove(false)}
        aria-labelledby="remove-discord-title"
      >
        <DialogTitle id="remove-discord-title">
          Remove Discord webhook?
        </DialogTitle>
        <DialogContent>
          <p>
            This stops automatic delivery and clears queued events for this
            webhook.
          </p>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirmRemove(false)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await unwrap(removeDiscordWebhook());
                setConfirmRemove(false);
                setUrl("");
                onSaved("Discord webhook removed.", "deletion");
              })
            }
          >
            Remove webhook
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
