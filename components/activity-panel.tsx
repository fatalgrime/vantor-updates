"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Alert, Button, MenuItem, TextField } from "@mui/material";
import { ExpandMoreRounded } from "@mui/icons-material";
import {
  readActivity,
  type ActivityFilters,
  type ActivityPage,
} from "@/app/activity-actions";
import { unwrap } from "@/lib/action-result";
import type { Company } from "@/lib/schema";

const initialFilters: ActivityFilters = {
  companyId: "",
  outcome: "all",
  from: "",
  to: "",
};
const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function ActivityPanel({ companies }: { companies: Company[] }) {
  const [draft, setDraft] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState<ActivityPage | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);

  useEffect(() => {
    const version = ++requestVersion.current;
    unwrap(readActivity(filters)).then(
      (result) => {
        if (version === requestVersion.current) setPage(result);
      },
      (cause) => {
        if (version === requestVersion.current)
          setError(
            cause instanceof Error
              ? cause.message
              : "Activity could not be loaded.",
          );
      },
    );
    return () => {
      requestVersion.current++;
    };
  }, [filters]);

  function apply(next: ActivityFilters) {
    requestVersion.current++;
    setPage(null);
    setLoadingMore(false);
    setError("");
    setFilters({ ...next });
  }

  async function loadMore() {
    if (!page?.next || loadingMore) return;
    const version = requestVersion.current;
    setLoadingMore(true);
    setError("");
    try {
      const next = await unwrap(
        readActivity({ ...filters, cursor: page.next }),
      );
      if (version === requestVersion.current)
        setPage({ items: [...page.items, ...next.items], next: next.next });
    } catch (cause) {
      if (version === requestVersion.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Older activity could not be loaded.",
        );
    } finally {
      if (version === requestVersion.current) setLoadingMore(false);
    }
  }

  return (
    <>
      <form
        className="admin-filter"
        onSubmit={(event) => {
          event.preventDefault();
          apply(draft);
        }}
      >
        <TextField
          select
          label="Outcome"
          value={draft.outcome}
          onChange={(event) =>
            setDraft({
              ...draft,
              outcome: event.target.value as ActivityFilters["outcome"],
            })
          }
        >
          <MenuItem value="all">All activity</MenuItem>
          <MenuItem value="errors">Errors</MenuItem>
          <MenuItem value="completed">Completed</MenuItem>
        </TextField>
        <TextField
          select
          label="Company"
          value={draft.companyId}
          onChange={(event) =>
            setDraft({ ...draft, companyId: event.target.value })
          }
        >
          <MenuItem value="">All companies</MenuItem>
          {companies.map((company) => (
            <MenuItem key={company.id} value={company.id}>
              {company.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          type="date"
          label="From (UTC)"
          value={draft.from}
          onChange={(event) => setDraft({ ...draft, from: event.target.value })}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          type="date"
          label="Through (UTC)"
          value={draft.to}
          onChange={(event) => setDraft({ ...draft, to: event.target.value })}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { min: draft.from || undefined },
          }}
        />
        <Button type="submit" variant="outlined">
          Apply filters
        </Button>
        <Button
          onClick={() => {
            setDraft(initialFilters);
            apply(initialFilters);
          }}
        >
          Clear filters
        </Button>
      </form>
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            !page && (
              <Button onClick={() => apply(filters)} color="inherit">
                Retry
              </Button>
            )
          }
        >
          {error}
        </Alert>
      )}
      {!page && !error && <p role="status">Loading activity…</p>}
      {page?.items.length === 0 && (
        <div className="empty-state">No activity matches these filters.</div>
      )}
      {page?.items.map((item) => (
        <details className="activity-item" key={item.id}>
          <summary>
            <div className="activity-overview">
              <div className="activity-title">
                <strong>{item.action}</strong>
                {item.failed && <span className="activity-error">Error</span>}
              </div>
              <span className="activity-meta">
                {item.actor ?? "Staff member"} ·{" "}
                {item.companyId &&
                  `${companies.find((company) => company.id === item.companyId)?.name ?? "Company"} · `}
                <time dateTime={item.createdAt.toISOString()}>
                  {dateFormat.format(item.createdAt)} UTC
                </time>
              </span>
            </div>
            <ExpandMoreRounded fontSize="small" aria-hidden="true" />
          </summary>
          <dl className="activity-details">
            <dt>Outcome</dt>
            <dd>{item.failed ? "Failed" : "Completed"}</dd>
            {item.details.map(({ label, value }) => (
              <Fragment key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </Fragment>
            ))}
            <dt>Activity ID</dt>
            <dd>{item.id}</dd>
          </dl>
        </details>
      ))}
      {page?.next && (
        <div className="load-more">
          <Button variant="outlined" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Load older activity"}
          </Button>
        </div>
      )}
    </>
  );
}
