"use client";

import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fade,
  FormControlLabel,
  IconButton,
  MenuItem,
  Switch,
  TextField,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import { AddRounded, DeleteOutline, EditOutlined } from "@mui/icons-material";
import {
  removeAnnouncement,
  saveAnnouncement,
} from "@/app/announcement-actions";
import { unwrap } from "@/lib/action-result";
import { publicationStatusLabel } from "@/lib/policy";
import type { Announcement } from "@/lib/schema";
import {
  announcementType,
  announcementTypes,
  announcementTypeLabels,
} from "@/lib/announcement";

type DialogState =
  | { mode: "edit"; item?: Announcement }
  | { mode: "remove"; item: Announcement };

export function AnnouncementsPanel({
  announcements,
  onSaved,
}: {
  announcements: Announcement[];
  onSaved: (message: string, type?: "deletion" | "editing" | "success") => void;
}) {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [dialog, setDialog] = useState<
    (DialogState & { open: boolean }) | null
  >(null);
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [dismissible, setDismissible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function open(next: DialogState) {
    setError("");
    setStatus(next.item?.publishedAt ? "published" : "draft");
    setDismissible(next.item?.dismissible ?? false);
    setDialog({ ...next, open: true });
  }

  function close() {
    setDialog((current) => current && { ...current, open: false });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog?.open || busy) return;
    const form = new FormData(event.currentTarget);
    const { item } = dialog;
    const target = item ? { id: item.id, revision: item.revision } : undefined;
    setBusy(true);
    setError("");
    try {
      if (dialog.mode === "remove") {
        await unwrap(removeAnnouncement(target));
        onSaved("Announcement removed.", "deletion");
      } else {
        await unwrap(
          saveAnnouncement({
            target,
            title: form.get("title"),
            message: form.get("message"),
            type: form.get("type"),
            linkLabel: form.get("linkLabel"),
            linkUrl: form.get("linkUrl"),
            status,
            dismissible,
          }),
        );
        onSaved(
          status === "published"
            ? dialog.item?.publishedAt
              ? "Announcement updated."
              : "Announcement published."
            : dialog.item?.publishedAt
              ? "Announcement moved to drafts."
              : "Draft saved.",
          dialog.item ? "editing" : "success",
        );
      }
      close();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to complete the request.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="admin-section-header">
        <div>
          <h2>Site announcements</h2>
          <p className="admin-announcements-intro">
            Published announcements appear across the website.
          </p>
        </div>
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() => open({ mode: "edit" })}
        >
          New announcement
        </Button>
      </div>
      {announcements.length ? (
        <ul className="admin-announcements">
          {announcements.map((item) => {
            const status = item.publishedAt ? "published" : "draft";
            return (
              <li key={item.id}>
                <div>
                  <div className="announcement-row-heading">
                    <h3>{item.title}</h3>
                    <span className={`status-label ${status}`}>
                      {publicationStatusLabel(status)}
                    </span>
                  </div>
                  <span className="announcement-type-label">
                    {announcementTypeLabels[announcementType(item.type)]}
                  </span>
                  <p>{item.message}</p>
                  {item.linkLabel && <p>Button · {item.linkLabel}</p>}
                </div>
                <div className="announcement-row-actions">
                  <Tooltip title="Edit announcement">
                    <IconButton
                      aria-label={`Edit announcement: ${item.title}`}
                      onClick={() => open({ mode: "edit", item })}
                    >
                      <EditOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Remove announcement">
                    <IconButton
                      aria-label={`Remove announcement: ${item.title}`}
                      onClick={() => open({ mode: "remove", item })}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty-state">
          <h3>No site announcements</h3>
          <p>Create an announcement and publish it when it’s ready.</p>
        </div>
      )}
      {dialog && (
        <Dialog
          open={dialog.open}
          fullWidth
          maxWidth="sm"
          aria-labelledby="site-announcement-dialog-title"
          onClose={busy ? undefined : close}
          slots={{ transition: Fade }}
          slotProps={{
            transition: {
              onExited: () =>
                setDialog((current) => (current?.open ? current : null)),
            },
          }}
          transitionDuration={reduceMotion ? 0 : { enter: 200, exit: 160 }}
        >
          <DialogTitle id="site-announcement-dialog-title">
            {dialog.mode === "remove"
              ? "Remove announcement?"
              : dialog.item
                ? "Edit announcement"
                : "New announcement"}
          </DialogTitle>
          <form onSubmit={submit} aria-busy={busy}>
            <DialogContent className="dialog-fields announcement-dialog-fields">
              {error && <Alert severity="error">{error}</Alert>}
              {dialog.mode === "remove" ? (
                <p>
                  “{dialog.item.title}” will be permanently removed from the
                  site and the dashboard.
                </p>
              ) : (
                <>
                  <TextField
                    label="Title"
                    name="title"
                    defaultValue={dialog.item?.title}
                    required
                    disabled={busy}
                    slotProps={{ htmlInput: { maxLength: 100 } }}
                  />
                  <TextField
                    label="Message"
                    name="message"
                    defaultValue={dialog.item?.message}
                    multiline
                    minRows={3}
                    required
                    disabled={busy}
                    slotProps={{ htmlInput: { maxLength: 600 } }}
                  />
                  <TextField
                    select
                    label="Announcement type"
                    name="type"
                    defaultValue={announcementType(dialog.item?.type ?? "")}
                    disabled={busy}
                  >
                    {announcementTypes.map((type) => (
                      <MenuItem value={type} key={type}>
                        {announcementTypeLabels[type]}
                      </MenuItem>
                    ))}
                  </TextField>
                  <div className="announcement-link-fields">
                    <TextField
                      label="Button label (optional)"
                      name="linkLabel"
                      defaultValue={dialog.item?.linkLabel ?? ""}
                      disabled={busy}
                      slotProps={{ htmlInput: { maxLength: 48 } }}
                    />
                    <TextField
                      label="Button link"
                      name="linkUrl"
                      defaultValue={dialog.item?.linkUrl ?? ""}
                      disabled={busy}
                      helperText="Use an HTTPS address or a path like /companies."
                      slotProps={{ htmlInput: { maxLength: 500 } }}
                    />
                  </div>
                  <TextField
                    select
                    label="Publication status"
                    value={status}
                    disabled={busy}
                    onChange={(event) =>
                      setStatus(
                        event.target.value === "published"
                          ? "published"
                          : "draft",
                      )
                    }
                  >
                    <MenuItem value="draft">Draft</MenuItem>
                    <MenuItem value="published">Published</MenuItem>
                  </TextField>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={dismissible}
                        onChange={(_, checked) => setDismissible(checked)}
                        disabled={busy}
                      />
                    }
                    label="Allow visitors to dismiss this announcement"
                  />
                </>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                color={dialog.mode === "remove" ? "error" : "primary"}
                disabled={busy}
              >
                {busy
                  ? "Working…"
                  : dialog.mode === "remove"
                    ? "Remove announcement"
                    : status === "draft"
                      ? "Save draft"
                      : dialog.item?.publishedAt
                        ? "Save changes"
                        : "Publish announcement"}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
