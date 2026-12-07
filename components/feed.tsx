"use client";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { SiteLink as Link } from "@/components/site-link";
import { Button, TextField, InputAdornment, MenuItem } from "@mui/material";
import {
  ArrowBackRounded,
  ForumOutlined,
  SearchRounded,
  SportsEsportsOutlined,
  ChevronRightRounded,
} from "@mui/icons-material";
import type { Company } from "@/lib/schema";
import type { FeedEntry } from "@/lib/feed-entry";
import { categories } from "@/lib/policy";
import { CompanyIcon, UpdateCard } from "./update-card";
import { companyBrand } from "@/lib/company-brand";

function publicationTime(entry: FeedEntry) {
  return entry.publishedAt ? new Date(entry.publishedAt).getTime() : 0;
}
function publicationLabel(entry: FeedEntry) {
  return entry.publishedAt
    ? new Date(entry.publishedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
}
const lastVisitKey = "vantor-updates-last-visit";
const sessionVisitKey = "vantor-updates-session-baseline";

export function Feed({
  companies,
  entries,
  demo,
  company,
}: {
  companies: Company[];
  entries: FeedEntry[];
  demo: boolean;
  company?: Company;
}) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState("all");
  const [category, setCategory] = useState("all");
  const [period, setPeriod] = useState("all");
  const [limit, setLimit] = useState(6);
  const [lastVisit, setLastVisit] = useState<number | null>(null);
  const query = useDeferredValue(q.trim().toLowerCase());
  useEffect(() => {
    try {
      const sessionVisit = sessionStorage.getItem(sessionVisitKey);
      const savedVisit = sessionVisit ?? localStorage.getItem(lastVisitKey);
      const parsedVisit = savedVisit ? Number(savedVisit) : 0;
      const previousVisit =
        Number.isFinite(parsedVisit) && parsedVisit > 0 ? parsedVisit : null;
      if (sessionVisit === null)
        sessionStorage.setItem(
          sessionVisitKey,
          String(previousVisit ?? Date.now()),
        );
      setLastVisit(previousVisit);
    } catch {
      setLastVisit(null);
    }

    function recordVisit() {
      try {
        localStorage.setItem(lastVisitKey, String(Date.now()));
      } catch {
        // Recent-update labels are optional when browser storage is unavailable.
      }
    }
    window.addEventListener("pagehide", recordVisit);
    return () => window.removeEventListener("pagehide", recordVisit);
  }, []);
  const searchable = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        text: `${entry.title} ${entry.summary} ${entry.body}`.toLowerCase(),
        published: publicationTime(entry),
      })),
    [entries],
  );
  const brand = useMemo(
    () => (company ? companyBrand(company.color) : undefined),
    [company?.color],
  );
  const filtered = useMemo(
    () =>
      searchable
        .filter(
          ({ entry: e, text, published }) =>
            (!company || e.companyId === company.id) &&
            (selected === "all" || e.companyId === selected) &&
            (category === "all" || e.category === category) &&
            text.includes(query) &&
            (period === "all" ||
              published > Date.now() - Number(period) * 86400000),
        )
        .sort(
          (a, b) =>
            (company ? Number(b.entry.pinned) - Number(a.entry.pinned) : 0) ||
            b.published - a.published ||
            a.entry.slug.localeCompare(b.entry.slug),
        )
        .map(({ entry }) => entry),
    [searchable, company, selected, category, query, period],
  );
  const latestByCompany = useMemo(() => {
    const latest = new Map<string, FeedEntry>();
    for (const entry of entries) {
      const current = latest.get(entry.companyId);
      if (!current || publicationTime(entry) > publicationTime(current))
        latest.set(entry.companyId, entry);
    }
    return latest;
  }, [entries]);
  const hasFilters =
    !!q.trim() || selected !== "all" || category !== "all" || period !== "all";
  function clearFilters() {
    setQ("");
    setSelected("all");
    setCategory("all");
    setPeriod("all");
    setLimit(6);
  }
  return (
    <div
      className={`page-container overview-page ${company ? "company-changelog-page" : "home-overview-page"}`}
      style={
        brand
          ? ({
              "--company-brand": brand.base,
              "--company-accent-light": brand.light,
              "--company-accent-dark": brand.dark,
            } as CSSProperties)
          : undefined
      }
    >
      <section className="page-heading">
        {company && (
          <Button
            component={Link}
            href="/companies"
            className="page-back-button"
            variant="outlined"
            size="small"
            startIcon={<ArrowBackRounded />}
          >
            All companies
          </Button>
        )}
        <div className="heading-title">
          {company && <CompanyIcon company={company} size={40} />}
          <h1>{company?.name ?? "Vantor Updates"}</h1>
        </div>
        <p>
          {company?.description ??
            "The latest announcements, features, and improvements across Vantor companies."}
        </p>
        {company && (company.robloxUrl || company.discordUrl) && (
          <div
            className="company-social-links"
            aria-label={`${company.name} social links`}
          >
            {company.robloxUrl && (
              <Button
                component="a"
                href={company.robloxUrl}
                target="_blank"
                rel="noreferrer"
                variant="outlined"
                size="small"
                startIcon={<SportsEsportsOutlined />}
              >
                Roblox
              </Button>
            )}
            {company.discordUrl && (
              <Button
                component="a"
                href={company.discordUrl}
                target="_blank"
                rel="noreferrer"
                variant="outlined"
                size="small"
                startIcon={<ForumOutlined />}
              >
                Discord
              </Button>
            )}
          </div>
        )}
      </section>
      {demo && (
        <p className="demo-notice">
          Sample updates · Staff publishing is available after database setup.
        </p>
      )}
      <div className={company ? undefined : "home-overview-layout"}>
        {!company && (
          <section
            className="company-overview"
            aria-labelledby="companies-heading"
          >
            <div className="section-heading">
              <h2 id="companies-heading">Companies</h2>
              <span>
                {companies.length}{" "}
                {companies.length === 1 ? "company" : "companies"}
              </span>
            </div>
            <ul className="company-overview-list">
              {companies.map((c) => {
                const latest = latestByCompany.get(c.id);
                return (
                  <li key={c.id}>
                    <Link
                      href={`/companies/${c.slug}`}
                      className="company-overview-row"
                    >
                      <CompanyIcon company={c} size={36} />
                      <span className="company-row-content">
                        <span className="company-row-name">{c.name}</span>
                        <span className="company-latest">
                          {latest && (
                            <span className="sr-only">Latest update: </span>
                          )}
                          {latest?.title ?? "No published updates yet"}
                        </span>
                        {latest?.publishedAt && (
                          <time
                            className="company-latest-date"
                            dateTime={new Date(
                              latest.publishedAt,
                            ).toISOString()}
                          >
                            {publicationLabel(latest)}
                          </time>
                        )}
                      </span>
                      <ChevronRightRounded
                        className="row-chevron"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <section
          className="updates-section"
          aria-labelledby="updates-heading"
          aria-busy={query !== q.trim().toLowerCase() || undefined}
        >
          <div className="section-heading">
            <h2 id="updates-heading">
              {company ? "Changelog" : "Recent updates"}
            </h2>
            <span aria-live="polite">
              {filtered.length} {filtered.length === 1 ? "update" : "updates"}
            </span>
          </div>
          <div className={company ? undefined : "home-feed-panel"}>
            <div
              className={company ? "filter-bar company-filters" : "filter-bar"}
            >
              <TextField
                label="Search updates"
                placeholder="Search by keyword"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setLimit(6);
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
              {!company && (
                <TextField
                  select
                  label="Company"
                  value={selected}
                  onChange={(e) => {
                    setSelected(e.target.value);
                    setLimit(6);
                  }}
                >
                  <MenuItem value="all">All companies</MenuItem>
                  {companies.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <TextField
                select
                label="Category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setLimit(6);
                }}
              >
                <MenuItem value="all">All categories</MenuItem>
                {categories.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Date"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setLimit(6);
                }}
              >
                <MenuItem value="all">All time</MenuItem>
                <MenuItem value="7">Last 7 days</MenuItem>
                <MenuItem value="30">Last 30 days</MenuItem>
                <MenuItem value="90">Last 90 days</MenuItem>
              </TextField>
            </div>
            {hasFilters && filtered.length > 0 && (
              <div className="filter-summary">
                <Button size="small" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            )}
            <div className="updates-grid">
              {filtered.slice(0, limit).map((e) => {
                const c = companies.find((c) => c.id === e.companyId);
                return c ? (
                  <UpdateCard
                    key={e.id}
                    entry={e}
                    company={c}
                    isNew={lastVisit !== null && publicationTime(e) > lastVisit}
                  />
                ) : null;
              })}
            </div>
            {!filtered.length && (
              <div className="empty-state feed-empty">
                <h3>
                  {hasFilters
                    ? "No matching updates"
                    : "No published updates yet"}
                </h3>
                <p>
                  {hasFilters
                    ? "Try a different search or clear your filters."
                    : "Published updates will appear here."}
                </p>
                {hasFilters && (
                  <Button onClick={clearFilters}>Clear filters</Button>
                )}
              </div>
            )}
            {filtered.length > limit && (
              <div className="load-more">
                <Button
                  variant="outlined"
                  onClick={() => setLimit((n) => n + 6)}
                >
                  Load more updates
                </Button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
