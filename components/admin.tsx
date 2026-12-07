"use client";
import { unwrap, type ActionResult } from "@/lib/action-result";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SiteLink as Link } from "@/components/site-link";
import { signOut } from "next-auth/react";
import {
  Alert,
  Autocomplete,
  Button,
  Tab,
  Tabs,
  TextField,
  MenuItem,
  IconButton,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel,
  Grow,
  Snackbar,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import {
  AddRounded,
  EditOutlined,
  DeleteOutline,
  DeleteForeverRounded,
  LogoutOutlined,
  ImageOutlined,
  CheckCircleOutlineRounded,
  EditOutlined as EditToastOutlined,
  ErrorOutlineRounded,
  InfoOutlined,
  ArticleOutlined,
  BusinessOutlined,
  CampaignOutlined,
  ChevronRightRounded,
  EditNoteOutlined,
  HistoryRounded,
  PeopleOutlineRounded,
  ScheduleRounded,
  SendOutlined,
  SearchRounded,
  TaskAltRounded,
} from "@mui/icons-material";
import type { Announcement, Company, Entry } from "@/lib/schema";
import {
  deleteEntry,
  saveCompany,
  saveStaff,
  uploadImage,
} from "@/app/actions";
import { ActivityPanel } from "./activity-panel";
import { AdminGreeting } from "./admin-greeting";
import { AnnouncementsPanel } from "./announcements-panel";
import { DiscordLogsPanel } from "./discord-logs-panel";
import { EntryEditor } from "./entry-editor";
import { CompanyIcon } from "./update-card";
import {
  canResetStaffPassword,
  canManageAnnouncements,
  displayStatus,
  publicationStatusLabel,
  publicationStatusLabels,
  roleLabels,
} from "@/lib/policy";

const updateDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function staffRoleLabel(role: string) {
  return Object.hasOwn(roleLabels, role)
    ? roleLabels[role as keyof typeof roleLabels]
    : role.replaceAll("_", " ");
}
type Staff = {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  companyIds: string[];
};
type CompanyForm = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  initials: string;
  logo: string | null;
  robloxUrl: string | null;
  discordUrl: string | null;
};
type NoticeType = "deletion" | "editing" | "success" | "information" | "error";
type StaffForm = {
  id?: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  companyIds: string[];
  password: string;
};
type Props = {
  user: {
    id: string;
    name: string;
    nameChangedAt: number | null;
    email: string;
    role: string;
    companyIds: string[];
  };
  companies: Company[];
  entries: Entry[];
  announcements: Announcement[];
  discordLogsAvailable: boolean;
  staff: Staff[];
  loadedAt: number;
};
export function Admin({
  user,
  companies,
  entries,
  announcements,
  discordLogsAvailable,
  staff,
  loadedAt,
}: Props) {
  const router = useRouter();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [tab, setTab] = useState<
    "updates" | "companies" | "announcements" | "staff" | "activity" | "discord"
  >("updates");
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [unsavedUpdate, setUnsavedUpdate] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [company, setCompany] = useState("all");
  const [companyForm, setCompanyForm] = useState<CompanyForm | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const [staffForm, setStaffForm] = useState<StaffForm | null>(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [publicationClock, setPublicationClock] = useState(loadedAt);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
    type: NoticeType;
    open: boolean;
  } | null>(null);
  const manager = ["super_admin", "company_admin"].includes(user.role);
  const managesAnnouncements = canManageAnnouncements(user.role);
  function showNotice(message: string, type: NoticeType = "success") {
    setNotice((current) => ({
      id: (current?.id ?? 0) + 1,
      message,
      type,
      open: true,
    }));
  }
  function dismissNotice() {
    setNotice((current) => current && { ...current, open: false });
  }
  async function perform(
    fn: () => Promise<ActionResult<unknown>>,
    message: string,
    type: NoticeType = "success",
  ) {
    setBusy(true);
    setError("");
    try {
      await unwrap(fn());
      showNotice(message, type);
      setCompanyForm(null);
      setStaffForm(null);
      setDeleting(null);
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to complete the action.",
      );
      showNotice(
        e instanceof Error ? e.message : "Unable to complete the action.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }
  const publicationTime = Math.max(loadedAt, publicationClock);
  useEffect(() => {
    const next = entries.reduce((soonest, entry) => {
      const at = entry.publishedAt?.getTime();
      return entry.status === "scheduled" && at && at > publicationTime
        ? Math.min(at, soonest)
        : soonest;
    }, Infinity);
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(
      () => setPublicationClock(Date.now()),
      Math.min(2_147_483_647, Math.max(0, next - Date.now())),
    );
    return () => window.clearTimeout(timer);
  }, [entries, publicationTime]);
  const now = new Date(publicationTime);
  const rows = entries.map((entry) => ({
    entry,
    status: displayStatus(entry.status, entry.publishedAt, now),
  }));
  const filtered = rows.filter(
    ({ entry: e, status: currentStatus }) =>
      (company === "all" || e.companyId === company) &&
      (status === "all" || currentStatus === status) &&
      e.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const stats = [
    {
      label: "Published",
      value: rows.filter((e) => e.status === "published").length,
      filter: "published",
      icon: TaskAltRounded,
    },
    {
      label: "Drafts",
      value: rows.filter((e) => e.status === "draft").length,
      filter: "draft",
      icon: EditNoteOutlined,
    },
    {
      label: "Scheduled",
      value: rows.filter((e) => e.status === "scheduled").length,
      filter: "scheduled",
      icon: ScheduleRounded,
    },
    {
      label: "Companies",
      value: companies.length,
      filter: "companies",
      icon: BusinessOutlined,
    },
  ] as const;
  const hasFilters = Boolean(
    query.trim() || company !== "all" || status !== "all",
  );

  function clearUpdateFilters() {
    setQuery("");
    setCompany("all");
    setStatus("all");
  }
  return (
    <div className="admin-page">
      <div className="admin-top">
        <div>
          <h1>Administration</h1>
          <AdminGreeting
            accountId={user.id}
            username={user.email.split("@")[0] || user.name}
            preferredName={user.nameChangedAt === null ? null : user.name}
            nameVersion={user.nameChangedAt ?? 0}
          />
        </div>
        <div className="admin-tools">
          <Button component={Link} href="/" variant="outlined">
            View site
          </Button>
          <Button
            startIcon={<LogoutOutlined />}
            onClick={async () => {
              if (
                unsavedUpdate &&
                !window.confirm("Discard your unsaved update and sign out?")
              )
                return;
              await signOut({ redirect: false });
              router.replace("/login");
              router.refresh();
            }}
          >
            Sign out
          </Button>
          {!editing && (
            <Button
              startIcon={<AddRounded />}
              variant="contained"
              onClick={() => setEditing("new")}
              disabled={!companies.length}
            >
              New update
            </Button>
          )}
        </div>
      </div>
      {error && !companyForm && !staffForm && !deleting && (
        <Alert severity="error" onClose={() => setError("")} sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}
      {editing ? (
        <EntryEditor
          key={editing === "new" ? "new" : editing.id}
          entry={editing === "new" ? undefined : editing}
          companies={companies}
          role={user.role}
          accountId={user.id}
          onDirtyChange={setUnsavedUpdate}
          onClose={(saved) => {
            setEditing(null);
            if (saved) showNotice("Update saved.", "editing");
          }}
        />
      ) : (
        <>
          <section className="admin-stats" aria-label="Workspace overview">
            {stats.map(({ label, value, filter, icon: Icon }) => (
              <button
                className="stat-card"
                type="button"
                key={filter}
                aria-pressed={
                  filter === "companies"
                    ? tab === "companies"
                    : tab === "updates" && status === filter
                }
                onClick={() => {
                  if (filter === "companies") setTab("companies");
                  else {
                    clearUpdateFilters();
                    setStatus(filter);
                    setTab("updates");
                  }
                }}
              >
                <span className="stat-icon" aria-hidden="true">
                  <Icon fontSize="small" />
                </span>
                <span className="stat-text">
                  <span>{label}</span>
                  <strong>{value.toLocaleString("en-US")}</strong>
                </span>
              </button>
            ))}
          </section>
          <div className="admin-dashboard">
            <Tabs
              className="admin-dashboard-tabs"
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="scrollable"
              allowScrollButtonsMobile
              aria-label="Administration sections"
            >
              <Tab
                id="admin-tab-updates"
                aria-controls="admin-dashboard-panel"
                value="updates"
                label="Updates"
                icon={<ArticleOutlined fontSize="small" />}
                iconPosition="start"
              />
              <Tab
                id="admin-tab-companies"
                aria-controls="admin-dashboard-panel"
                value="companies"
                label="Companies"
                icon={<BusinessOutlined fontSize="small" />}
                iconPosition="start"
              />
              {managesAnnouncements && (
                <Tab
                  id="admin-tab-announcements"
                  aria-controls="admin-dashboard-panel"
                  value="announcements"
                  label="Announcements"
                  icon={<CampaignOutlined fontSize="small" />}
                  iconPosition="start"
                />
              )}
              {manager && (
                <Tab
                  id="admin-tab-staff"
                  aria-controls="admin-dashboard-panel"
                  value="staff"
                  label="Staff"
                  icon={<PeopleOutlineRounded fontSize="small" />}
                  iconPosition="start"
                />
              )}
              <Tab
                id="admin-tab-activity"
                aria-controls="admin-dashboard-panel"
                value="activity"
                label="Activity"
                icon={<HistoryRounded fontSize="small" />}
                iconPosition="start"
              />
              {discordLogsAvailable && (
                <Tab
                  id="admin-tab-discord"
                  aria-controls="admin-dashboard-panel"
                  value="discord"
                  label="Discord logs"
                  icon={<SendOutlined fontSize="small" />}
                  iconPosition="start"
                />
              )}
            </Tabs>
            <div
              className="admin-panel"
              id="admin-dashboard-panel"
              role="tabpanel"
              aria-labelledby={`admin-tab-${tab}`}
            >
              {tab === "updates" ? (
                <>
                  <div className="admin-section-header">
                    <h2>Changelog entries</h2>
                    <span aria-live="polite">
                      {hasFilters
                        ? `${filtered.length} of ${entries.length}`
                        : entries.length}{" "}
                      {entries.length === 1 ? "update" : "updates"}
                    </span>
                  </div>
                  <div className="admin-filter admin-update-filters">
                    <TextField
                      label="Search updates"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      slotProps={{
                        input: {
                          startAdornment: (
                            <InputAdornment position="start">
                              <SearchRounded fontSize="small" />
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                    <TextField
                      select
                      label="Company"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                    >
                      <MenuItem value="all">All companies</MenuItem>
                      {companies.map((c) => (
                        <MenuItem key={c.id} value={c.id}>
                          {c.name}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      label="Status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <MenuItem value="all">All statuses</MenuItem>
                      {Object.entries(publicationStatusLabels).map(
                        ([value, label]) => (
                          <MenuItem value={value} key={value}>
                            {label}
                          </MenuItem>
                        ),
                      )}
                    </TextField>
                    {hasFilters && (
                      <Button size="small" onClick={clearUpdateFilters}>
                        Clear filters
                      </Button>
                    )}
                  </div>
                  {filtered.length > 0 && (
                    <div
                      className="admin-table-scroll"
                      role="region"
                      aria-label="Updates table"
                      tabIndex={0}
                    >
                      <table
                        className="admin-table"
                        role="table"
                        aria-label="Changelog entries"
                      >
                        <thead role="rowgroup">
                          <tr role="row">
                            <th role="columnheader" scope="col">
                              Update
                            </th>
                            <th role="columnheader" scope="col">
                              Company
                            </th>
                            <th role="columnheader" scope="col">
                              Status
                            </th>
                            <th role="columnheader" scope="col">
                              Updated
                            </th>
                            <th role="columnheader" scope="col">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody role="rowgroup">
                          {filtered.map(
                            ({ entry: e, status: currentStatus }) => (
                              <tr key={e.id} role="row">
                                <td role="cell">
                                  <strong>{e.title}</strong>
                                  <small>
                                    {e.category}
                                    {e.version && ` · v${e.version}`}
                                  </small>
                                </td>
                                <td role="cell" data-label="Company">
                                  {
                                    companies.find((c) => c.id === e.companyId)
                                      ?.name
                                  }
                                </td>
                                <td role="cell" data-label="Status">
                                  <span
                                    className={`status-label ${currentStatus}`}
                                  >
                                    {publicationStatusLabel(currentStatus)}
                                  </span>
                                </td>
                                <td role="cell" data-label="Updated">
                                  <time dateTime={e.updatedAt.toISOString()}>
                                    {updateDate.format(e.updatedAt)}
                                  </time>
                                </td>
                                <td role="cell" className="admin-row-actions">
                                  <Tooltip title="Edit update">
                                    <IconButton
                                      aria-label={`Edit ${e.title}`}
                                      onClick={() => setEditing(e)}
                                    >
                                      <EditOutlined fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  {manager && (
                                    <Tooltip title="Delete update">
                                      <IconButton
                                        aria-label={`Delete ${e.title}`}
                                        onClick={() => {
                                          setError("");
                                          setDeleting(e);
                                        }}
                                      >
                                        <DeleteOutline fontSize="small" />
                                      </IconButton>
                                    </Tooltip>
                                  )}
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {!filtered.length && (
                    <div className="empty-state">
                      {hasFilters
                        ? "No updates match these filters."
                        : companies.length
                          ? "No updates yet. Select New update to create one."
                          : "No companies are assigned to this workspace."}
                    </div>
                  )}
                </>
              ) : tab === "companies" ? (
                <>
                  <div className="admin-section-header">
                    <h2>Company profiles</h2>
                    {user.role === "super_admin" && (
                      <Button
                        startIcon={<AddRounded />}
                        onClick={() => {
                          setError("");
                          setCompanyForm({
                            name: "",
                            slug: "",
                            description: "",
                            initials: "",
                            color: "#203c78",
                            logo: null,
                            robloxUrl: null,
                            discordUrl: null,
                          });
                        }}
                        variant="outlined"
                        size="small"
                      >
                        Add company
                      </Button>
                    )}
                  </div>
                  {!companies.length && (
                    <div className="empty-state">
                      No companies are assigned to this workspace.
                    </div>
                  )}
                  <div className="admin-company-grid">
                    {companies.map((c) => (
                      <article className="admin-company-card" key={c.id}>
                        <div className="admin-company-heading">
                          <CompanyIcon company={c} size={32} />
                          <h3>{c.name}</h3>
                        </div>
                        {c.description && <p>{c.description}</p>}
                        <div className="admin-company-actions">
                          <Button
                            component={Link}
                            href={`/companies/${c.slug}`}
                            size="small"
                            endIcon={<ChevronRightRounded />}
                          >
                            View changelog
                          </Button>
                          {manager && (
                            <Button
                              size="small"
                              startIcon={<EditOutlined />}
                              onClick={() => {
                                setError("");
                                setCompanyForm(c);
                              }}
                            >
                              Edit settings
                            </Button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              ) : managesAnnouncements && tab === "announcements" ? (
                <AnnouncementsPanel
                  announcements={announcements}
                  onSaved={showNotice}
                />
              ) : manager && tab === "staff" ? (
                <>
                  <div className="admin-section-header">
                    <h2>Staff access</h2>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<AddRounded />}
                      onClick={() => {
                        setError("");
                        setStaffForm({
                          name: "",
                          email: "",
                          password: "",
                          role: "editor",
                          companyIds: [],
                          active: true,
                        });
                        setConfirmPassword("");
                      }}
                    >
                      Add staff member
                    </Button>
                  </div>
                  {!staff.length && (
                    <div className="empty-state">
                      No staff accounts to show.
                    </div>
                  )}
                  {staff.length > 0 && (
                    <div
                      className="admin-table-scroll"
                      role="region"
                      aria-label="Staff table"
                      tabIndex={0}
                    >
                      <table
                        className="admin-table"
                        role="table"
                        aria-label="Staff accounts"
                      >
                        <thead role="rowgroup">
                          <tr role="row">
                            <th role="columnheader" scope="col">
                              Name
                            </th>
                            <th role="columnheader" scope="col">
                              Role
                            </th>
                            <th role="columnheader" scope="col">
                              Companies
                            </th>
                            <th role="columnheader" scope="col">
                              Status
                            </th>
                            <th role="columnheader" scope="col">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody role="rowgroup">
                          {staff.map((s) => (
                            <tr key={s.id} role="row">
                              <td role="cell">
                                <strong>{s.name}</strong>
                                <small>{s.email}</small>
                              </td>
                              <td role="cell" data-label="Role">
                                {staffRoleLabel(s.role)}
                              </td>
                              <td role="cell" data-label="Companies">
                                {s.role === "super_admin"
                                  ? "All companies"
                                  : s.companyIds
                                      .map(
                                        (id) =>
                                          companies.find((c) => c.id === id)
                                            ?.name,
                                      )
                                      .filter(Boolean)
                                      .join(", ") || "Unassigned"}
                              </td>
                              <td role="cell" data-label="Status">
                                <span
                                  className={`status-label ${s.active ? "published" : ""}`}
                                >
                                  {s.active ? "Active" : "Disabled"}
                                </span>
                              </td>
                              <td role="cell" className="admin-row-actions">
                                <IconButton
                                  aria-label={`Edit ${s.name}`}
                                  onClick={() => {
                                    setError("");
                                    setStaffForm({ ...s, password: "" });
                                    setConfirmPassword("");
                                  }}
                                >
                                  <EditOutlined fontSize="small" />
                                </IconButton>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : tab === "discord" && discordLogsAvailable ? (
                <DiscordLogsPanel onSaved={showNotice} />
              ) : (
                <>
                  <div className="admin-section-header">
                    <h2>Activity log</h2>
                  </div>
                  <ActivityPanel companies={companies} />
                </>
              )}
            </div>
          </div>
        </>
      )}
      <Dialog
        open={!!deleting}
        onClose={() => !busy && setDeleting(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete this update?</DialogTitle>
        <DialogContent>
          <p>
            “{deleting?.title}” will be permanently removed. Its history will
            remain in the activity log.
          </p>
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} disabled={busy}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={() =>
              deleting &&
              perform(
                () =>
                  deleteEntry(deleting.id, deleting.updatedAt.toISOString()),
                "Update deleted.",
                "deletion",
              )
            }
          >
            {busy ? "Deleting…" : "Delete update"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!companyForm}
        onClose={() => !busy && setCompanyForm(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {companyForm?.id ? "Company settings" : "Add company"}
        </DialogTitle>
        {companyForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              perform(
                () => saveCompany(companyForm),
                "Company saved.",
                companyForm.id ? "editing" : "success",
              );
            }}
          >
            <DialogContent className="dialog-fields">
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Company name"
                value={companyForm.name}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, name: e.target.value })
                }
                required
              />
              <TextField
                label="URL slug"
                helperText="Lowercase letters, numbers, and hyphens."
                value={companyForm.slug}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, slug: e.target.value })
                }
                required
              />
              <TextField
                label="Description"
                value={companyForm.description}
                onChange={(e) =>
                  setCompanyForm({
                    ...companyForm,
                    description: e.target.value,
                  })
                }
                multiline
                rows={3}
                required
              />
              <TextField
                label="Roblox URL"
                type="url"
                placeholder="https://www.roblox.com/..."
                value={companyForm.robloxUrl ?? ""}
                onChange={(e) =>
                  setCompanyForm({
                    ...companyForm,
                    robloxUrl: e.target.value || null,
                  })
                }
                helperText="Shown below the changelog description when provided."
              />
              <TextField
                label="Discord URL"
                type="url"
                placeholder="https://discord.gg/..."
                value={companyForm.discordUrl ?? ""}
                onChange={(e) =>
                  setCompanyForm({
                    ...companyForm,
                    discordUrl: e.target.value || null,
                  })
                }
              />
              <TextField
                label="Initials (up to 3 characters)"
                value={companyForm.initials}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, initials: e.target.value })
                }
                inputProps={{ maxLength: 3 }}
                required
              />
              <TextField
                label="Brand color"
                type="color"
                value={companyForm.color}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, color: e.target.value })
                }
              />
              <div className="company-logo-editor">
                {companyForm.logo && (
                  <img
                    className="company-logo-preview"
                    src={companyForm.logo}
                    alt="Company logo"
                  />
                )}
                <div className="company-logo-actions">
                  <Button
                    type="button"
                    onClick={() => logoInput.current?.click()}
                    variant="outlined"
                    startIcon={<ImageOutlined />}
                    disabled={busy}
                  >
                    Upload logo
                  </Button>
                  <input
                    ref={logoInput}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (!file || busy) return;
                      setBusy(true);
                      setError("");
                      try {
                        const form = new FormData();
                        form.set("file", file);
                        const logo = await unwrap(uploadImage(form));
                        setCompanyForm(
                          (current) => current && { ...current, logo },
                        );
                      } catch (e) {
                        setError(
                          e instanceof Error ? e.message : "Upload failed.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                  {companyForm.logo && (
                    <Button
                      startIcon={<DeleteOutline />}
                      disabled={busy}
                      onClick={() =>
                        setCompanyForm({ ...companyForm, logo: null })
                      }
                    >
                      Remove logo
                    </Button>
                  )}
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCompanyForm(null)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? "Saving…" : "Save company"}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
      <Dialog
        open={!!staffForm}
        onClose={() => !busy && setStaffForm(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {staffForm?.id ? "Staff settings" : "Add staff member"}
        </DialogTitle>
        {staffForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                staffForm.password &&
                staffForm.password !== confirmPassword
              ) {
                setError("Passwords do not match.");
                return;
              }
              perform(
                () => saveStaff(staffForm),
                "Staff account saved.",
                staffForm.id ? "editing" : "success",
              );
            }}
          >
            <DialogContent className="dialog-fields">
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Full name"
                value={staffForm.name}
                disabled={staffForm.id === user.id}
                helperText={
                  staffForm.id === user.id
                    ? "Change your name in Preferences."
                    : undefined
                }
                onChange={(e) =>
                  setStaffForm({ ...staffForm, name: e.target.value })
                }
                required
              />
              <TextField
                label="Email"
                type="email"
                value={staffForm.email}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, email: e.target.value })
                }
                required
              />
              {(!staffForm.id || canResetStaffPassword(user.role)) && (
                <TextField
                  label={
                    staffForm.id
                      ? "Reset password (optional)"
                      : "Initial password"
                  }
                  type="password"
                  autoComplete="new-password"
                  value={staffForm.password}
                  onChange={(e) =>
                    setStaffForm({ ...staffForm, password: e.target.value })
                  }
                  inputProps={{ minLength: 12, maxLength: 128 }}
                  required={!staffForm.id}
                  helperText={
                    staffForm.id
                      ? "Leave blank to keep the current password. Resetting signs the staff member out of all sessions."
                      : "At least 12 characters. Share the credentials through a secure channel."
                  }
                />
              )}
              {staffForm.password && (
                <TextField
                  label="Confirm password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  inputProps={{ minLength: 12, maxLength: 128 }}
                />
              )}
              {staffForm.id && !canResetStaffPassword(user.role) && (
                <p className="editor-hint">
                  Only Super Administrators can reset existing staff passwords.
                </p>
              )}
              <TextField
                label="Role"
                select
                value={staffForm.role}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, role: e.target.value })
                }
              >
                {(user.role === "super_admin"
                  ? ["super_admin", "company_admin", "editor", "viewer"]
                  : ["editor", "viewer"]
                ).map((r) => (
                  <MenuItem key={r} value={r}>
                    {staffRoleLabel(r)}
                  </MenuItem>
                ))}
              </TextField>
              <Autocomplete
                multiple
                disableCloseOnSelect
                size="small"
                limitTags={2}
                options={companies}
                value={companies.filter((company) =>
                  staffForm.companyIds.includes(company.id),
                )}
                getOptionLabel={(company) => company.name}
                getOptionKey={(company) => company.id}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                onChange={(_, selected) =>
                  setStaffForm({
                    ...staffForm,
                    companyIds: selected.map((company) => company.id),
                  })
                }
                disabled={busy || staffForm.role === "super_admin"}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Companies"
                    helperText={
                      staffForm.role === "super_admin"
                        ? "Super Administrators have access to all companies."
                        : "Select the companies this staff member can access."
                    }
                  />
                )}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={staffForm.active}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, active: e.target.checked })
                    }
                  />
                }
                label="Account active"
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setStaffForm(null)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="contained" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save staff member"}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
      <Snackbar
        key={notice?.id}
        open={!!notice?.open}
        autoHideDuration={4500}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        onClose={(_, reason) => {
          if (reason !== "clickaway") dismissNotice();
        }}
        slots={{ transition: Grow }}
        transitionDuration={reduceMotion ? 0 : { enter: 210, exit: 160 }}
        sx={{
          left: "auto",
          right: { xs: 12, sm: 24 },
          maxWidth: "calc(100% - 24px)",
        }}
      >
        <Alert
          role="status"
          severity={
            notice?.type === "error" || notice?.type === "deletion"
              ? "error"
              : notice?.type === "editing"
                ? "warning"
                : notice?.type === "information"
                  ? "info"
                  : "success"
          }
          variant="outlined"
          icon={
            notice?.type === "deletion" ? (
              <DeleteForeverRounded fontSize="small" />
            ) : notice?.type === "editing" ? (
              <EditToastOutlined fontSize="small" />
            ) : notice?.type === "information" ? (
              <InfoOutlined fontSize="small" />
            ) : notice?.type === "error" ? (
              <ErrorOutlineRounded fontSize="small" />
            ) : (
              <CheckCircleOutlineRounded fontSize="small" />
            )
          }
          onClose={dismissNotice}
          closeText="Dismiss notification"
          sx={{
            transformOrigin: "bottom right",
            bgcolor: "background.paper",
            boxShadow: 2,
            alignItems: "center",
            overflowWrap: "anywhere",
            ...(notice?.type === "information"
              ? {
                  borderColor: "#94a3b8",
                  color: "#475569",
                  "& .MuiAlert-icon": { color: "#64748b" },
                }
              : {}),
          }}
        >
          {notice?.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
