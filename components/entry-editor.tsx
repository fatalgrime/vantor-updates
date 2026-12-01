"use client";
import { unwrap } from "@/lib/action-result";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  Alert,
  Button,
  Switch,
  FormControlLabel,
  MenuItem,
  TextField,
  Paper,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { SaveOutlined, VisibilityOutlined } from "@mui/icons-material";
import type { Company, Entry } from "@/lib/schema";
import {
  categories,
  displayStatus,
  publicationStatusLabels,
} from "@/lib/policy";
import { saveEntry } from "@/app/actions";
import { markdownLimit } from "@/lib/markdown-editor";
import { CompanyIcon } from "./update-card";
import { UpdateArticle } from "./update-article";
import { MarkdownEditor } from "./markdown-editor";
import { useAppearance } from "./providers";

const localDraftSchema = z.object({
  revision: z.string(),
  fields: z.object({
    title: z.string().max(180),
    summary: z.string().max(500),
    body: z.string().max(markdownLimit),
    companyId: z.string(),
    category: z.enum(categories),
    version: z.string().max(40),
    status: z.enum(["draft", "published", "scheduled"]),
    publishedAt: z.string().max(32),
    featured: z.boolean(),
    pinned: z.boolean(),
  }),
});
type LocalDraft = z.infer<typeof localDraftSchema>;

export function EntryEditor({
  entry,
  companies,
  role,
  accountId,
  onClose,
  onDirtyChange,
}: {
  entry?: Entry;
  companies: Company[];
  role: string;
  accountId: string;
  onClose: (saved?: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const { dark } = useAppearance();
  const [title, setTitle] = useState(entry?.title ?? "");
  const [summary, setSummary] = useState(entry?.summary ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [companyId, setCompany] = useState(
    entry?.companyId ?? companies[0]?.id ?? "",
  );
  const [category, setCategory] = useState(entry?.category ?? "New Features");
  const [version, setVersion] = useState(entry?.version ?? "");
  const [status, setStatus] = useState(() =>
    entry ? displayStatus(entry.status, entry.publishedAt) : "draft",
  );
  const [publishedAt, setDate] = useState(() => {
    if (!entry?.publishedAt) return "";
    const date = new Date(entry.publishedAt);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [featured, setFeatured] = useState(entry?.featured ?? false);
  const [pinned, setPinned] = useState(entry?.pinned ?? false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [recovery, setRecovery] = useState<LocalDraft | null | undefined>(
    undefined,
  );
  const [localStatus, setLocalStatus] = useState<
    "saved" | "unavailable" | null
  >(null);
  const saved = useRef(false);
  const fields = {
    title,
    summary,
    body,
    companyId,
    category,
    version,
    status,
    publishedAt,
    featured,
    pinned,
  };
  const [initial] = useState(fields);
  const dirty = (Object.keys(fields) as (keyof typeof fields)[]).some(
    (key) => fields[key] !== initial[key],
  );
  const locked = role === "editor" && !!entry && entry.status !== "draft";
  const draftKey = `vantor:update-draft:${accountId}:${entry?.id ?? "new"}`;
  const revision = entry?.updatedAt.toISOString() ?? "";
  const snapshot = JSON.stringify({ revision, fields });
  const localOnly = !!entry && entry.status !== "draft";
  const company = companies.find((item) => item.id === companyId);
  const publicationDate =
    publishedAt === initial.publishedAt && entry?.publishedAt
      ? new Date(entry.publishedAt)
      : publishedAt
        ? new Date(publishedAt)
        : null;

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (locked) return;
    try {
      const raw = localStorage.getItem(draftKey);
      const parsed = localDraftSchema.safeParse(raw && JSON.parse(raw));
      setRecovery(parsed.success ? parsed.data : null);
    } catch {
      setRecovery(null);
    }
  }, [draftKey, locked]);

  useEffect(() => {
    if (locked || !dirty || recovery !== null) return;
    function store() {
      if (saved.current) return;
      try {
        localStorage.setItem(draftKey, snapshot);
        setLocalStatus("saved");
      } catch {
        setLocalStatus("unavailable");
      }
    }
    const timer = window.setTimeout(store, 450);
    window.addEventListener("pagehide", store);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", store);
    };
  }, [dirty, draftKey, locked, recovery, snapshot]);

  function discardLocalDraft() {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setLocalStatus(null);
    setRecovery(null);
  }

  function restoreDraft() {
    if (!recovery || locked) return;
    const draft = recovery.fields;
    setTitle(draft.title);
    setSummary(draft.summary);
    setBody(draft.body);
    if (!entry && companies.some((company) => company.id === draft.companyId))
      setCompany(draft.companyId);
    setCategory(draft.category);
    setVersion(draft.version);
    setStatus(role === "editor" ? "draft" : draft.status);
    setDate(draft.publishedAt);
    setFeatured(draft.featured);
    setPinned(draft.pinned);
    setRecovery(null);
    setLocalStatus("saved");
  }

  useEffect(() => {
    if (!dirty) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      if (saved.current) return;
      if (recovery === null) {
        try {
          localStorage.setItem(draftKey, snapshot);
        } catch {}
      }
      event.preventDefault();
      event.returnValue = "";
    }
    function beforeLink(event: MouseEvent) {
      if (
        saved.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (
        !link ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      )
        return;
      const destination = new URL(link.href);
      if (
        destination.origin !== location.origin ||
        (destination.pathname === location.pathname &&
          destination.search === location.search)
      )
        return;
      if (
        !window.confirm("Leave this page without saving the update to Vantor?")
      )
        event.preventDefault();
      else if (recovery === null) {
        try {
          localStorage.setItem(draftKey, snapshot);
        } catch {}
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeLink, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", beforeLink, true);
    };
  }, [dirty, draftKey, recovery, snapshot]);

  async function persist(targetStatus: string) {
    if (busy || uploading || locked || !company) return;
    setBusy(true);
    setError("");
    try {
      if (
        targetStatus !== "draft" &&
        publicationDate &&
        Number.isNaN(publicationDate.getTime())
      ) {
        throw new Error("Choose a valid publication date.");
      }
      await unwrap(
        saveEntry({
          id: entry?.id,
          updatedAt: entry?.updatedAt.toISOString(),
          companyId,
          title,
          summary,
          body,
          category,
          version,
          status: targetStatus,
          publishedAt:
            targetStatus === "draft"
              ? ""
              : (publicationDate?.toISOString() ?? ""),
          featured,
          pinned,
        }),
      );
      saved.current = true;
      discardLocalDraft();
      router.refresh();
      onClose(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save update.");
    } finally {
      setBusy(false);
    }
  }
  function saveDraft() {
    if (!localOnly) {
      void persist("draft");
      return;
    }
    if (recovery) {
      setError(
        "Restore or discard the saved draft before saving a new one on this device.",
      );
      return;
    }
    try {
      localStorage.setItem(draftKey, snapshot);
      setLocalStatus("saved");
    } catch {
      setLocalStatus("unavailable");
    }
  }
  return (
    <>
      <form
        className="editor-workspace"
        onSubmit={(event) => {
          event.preventDefault();
          void persist(status);
        }}
      >
        <div className="editor-preview-header">
          <div className="editor-heading">
            {company && <CompanyIcon company={company} size={44} />}
            <div>
              <h2>{entry ? "Edit update" : "Create an update"}</h2>
              {company && <p>{company.name}</p>}
            </div>
          </div>
          <div className="admin-tools editor-workspace-actions">
            {(dirty || localStatus === "saved") && (
              <span className="editor-unsaved" role="status">
                {localStatus === "saved"
                  ? "Draft on this device"
                  : "Unsaved changes"}
              </span>
            )}
            <Button
              variant="outlined"
              onClick={() => (dirty ? setConfirmDiscard(true) : onClose())}
              disabled={busy || uploading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={
                busy ? (
                  <CircularProgress color="inherit" size={15} />
                ) : (
                  <SaveOutlined />
                )
              }
              disabled={busy || uploading || locked || !companies.length}
            >
              Save {status === "draft" ? "draft" : "update"}
            </Button>
          </div>
        </div>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}
        {recovery && !locked && (
          <Alert severity="info" className="editor-recovery">
            <strong>A draft is saved on this device.</strong>
            {recovery.revision !== revision && (
              <p>
                The update has changed since the draft was saved. Review
                recovered content before publishing.
              </p>
            )}
            <div>
              <Button type="button" size="small" onClick={restoreDraft}>
                Restore draft
              </Button>
              <Button type="button" size="small" onClick={discardLocalDraft}>
                Discard saved draft
              </Button>
            </div>
          </Alert>
        )}
        {localStatus === "unavailable" && (
          <Alert severity="warning" className="editor-recovery">
            Draft recovery is unavailable on this device. Use Save to keep your
            changes.
          </Alert>
        )}
        {locked && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Published and scheduled updates can only be edited by
            administrators.
          </Alert>
        )}
        <div className="editor-grid">
          <Paper variant="outlined" className="editor-workspace-panel">
            <div className="editor-fields">
              <TextField
                label="Update title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                inputProps={{ minLength: 3, maxLength: 180 }}
                disabled={locked}
              />
              <TextField
                label="Short summary"
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                required
                multiline
                rows={2}
                inputProps={{ minLength: 10, maxLength: 500 }}
                disabled={locked}
              />
              <div className="editor-content">
                <div className="editor-content-tools">
                  <label htmlFor="editor-update-content">
                    Content <span aria-hidden="true">*</span>
                  </label>
                  <Button
                    type="button"
                    size="small"
                    startIcon={<VisibilityOutlined />}
                    onClick={() => setPreview(true)}
                  >
                    Preview update
                  </Button>
                </div>
                <MarkdownEditor
                  value={body}
                  onChange={setBody}
                  readOnly={locked}
                  saving={busy}
                  onUploadChange={setUploading}
                  onSaveDraft={saveDraft}
                  draftLabel={
                    localOnly ? "Save draft on this device" : "Save draft"
                  }
                />
              </div>
            </div>
          </Paper>
          <Paper
            component="aside"
            variant="outlined"
            className="editor-settings"
            aria-labelledby="editor-publishing-heading"
          >
            <div className="editor-sidebar">
              <h3 id="editor-publishing-heading">Publishing</h3>
              <TextField
                select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={role === "editor"}
                helperText={
                  status === "draft"
                    ? role === "editor"
                      ? "An administrator can publish this draft."
                      : "Visible only to authorized staff."
                    : undefined
                }
              >
                {Object.entries(publicationStatusLabels).map(
                  ([value, label]) => (
                    <MenuItem value={value} key={value}>
                      {label}
                    </MenuItem>
                  ),
                )}
              </TextField>
              {status !== "draft" && (
                <TextField
                  type="datetime-local"
                  label="Publication date (local time)"
                  value={publishedAt}
                  onChange={(e) => setDate(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  required={status === "scheduled"}
                  disabled={locked}
                  helperText={
                    status === "published"
                      ? "Leave blank to publish now."
                      : "The update goes live at this time."
                  }
                />
              )}
            </div>
            <div className="editor-sidebar">
              <h3>Update details</h3>
              <TextField
                select
                label="Company"
                value={companyId}
                onChange={(e) => setCompany(e.target.value)}
                disabled={!!entry}
              >
                {companies.map((c) => (
                  <MenuItem value={c.id} key={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={locked}
              >
                {categories.map((c) => (
                  <MenuItem value={c} key={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Version (optional)"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                inputProps={{ maxLength: 40 }}
                disabled={locked}
              />
            </div>
            <div className="editor-sidebar editor-visibility">
              <h3>Visibility</h3>
              <FormControlLabel
                labelPlacement="start"
                control={
                  <Switch
                    size="small"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    disabled={locked}
                  />
                }
                label="Feature on the overview"
              />
              <FormControlLabel
                labelPlacement="start"
                control={
                  <Switch
                    size="small"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    disabled={locked}
                  />
                }
                label="Pin to company changelog"
              />
            </div>
          </Paper>
        </div>
      </form>
      <Dialog
        open={preview}
        onClose={() => setPreview(false)}
        className={dark ? "dark" : undefined}
        fullWidth
        maxWidth="md"
        aria-labelledby="preview-update-title"
      >
        <DialogTitle id="preview-update-title">Update preview</DialogTitle>
        <DialogContent className="editor-preview">
          <UpdateArticle
            company={company}
            entry={{
              title: title || "Your update title",
              summary,
              body: body || "_Your content preview will appear here._",
              category,
              version,
              publishedAt:
                status !== "draft" &&
                publicationDate &&
                Number.isFinite(publicationDate.getTime())
                  ? publicationDate
                  : null,
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(false)}>Back to editing</Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        aria-labelledby="discard-update-title"
      >
        <DialogTitle id="discard-update-title">
          Discard unsaved changes?
        </DialogTitle>
        <DialogContent>
          <p>Your changes to this update will be lost.</p>
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmDiscard(false)}>
            Keep editing
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              saved.current = true;
              discardLocalDraft();
              onClose();
            }}
          >
            Discard changes
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
