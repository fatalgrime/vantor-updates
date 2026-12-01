import { SiteLink as Link } from "@/components/site-link";
import { companyDirectoryData } from "@/lib/data";
import { CompanyIcon } from "@/components/update-card";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { ChevronRightRounded } from "@mui/icons-material";

export const metadata = { title: "Companies" };

const publicationDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export default function Companies() {
  return (
    <Suspense fallback={<PageSkeleton variant="directory" />}>
      <CompanyDirectory />
    </Suspense>
  );
}

async function CompanyDirectory() {
  const { companies, entries } = await companyDirectoryData();
  const summaries = new Map<
    string,
    { count: number; latest: (typeof entries)[number] }
  >();
  for (const entry of entries) {
    const summary = summaries.get(entry.companyId);
    if (!summary) {
      summaries.set(entry.companyId, { count: 1, latest: entry });
      continue;
    }
    summary.count++;
    const published = entry.publishedAt?.getTime() ?? 0;
    const previous = summary.latest.publishedAt?.getTime() ?? 0;
    if (
      published > previous ||
      (published === previous && entry.slug < summary.latest.slug)
    )
      summary.latest = entry;
  }

  return (
    <div className="page-container directory">
      <header className="directory-heading">
        <h1>Companies</h1>
        <p className="page-intro">
          Find the latest releases and announcements from Vantor companies.
        </p>
      </header>
      {!companies.length && (
        <div className="empty-state feed-empty">
          <h2>No companies listed yet</h2>
          <p>Company changelogs will appear here when they’re available.</p>
        </div>
      )}
      <div className="directory-grid">
        {[...companies]
          .sort((a, b) => a.name.localeCompare(b.name, "en"))
          .map((company) => {
            const summary = summaries.get(company.id);
            const latest = summary?.latest;
            const count = summary?.count ?? 0;
            return (
              <article className="directory-card" key={company.id}>
                <header className="directory-card-heading">
                  <span aria-hidden="true">
                    <CompanyIcon company={company} size={40} />
                  </span>
                  <h2>{company.name}</h2>
                </header>
                {company.description && (
                  <p className="directory-card-description">
                    {company.description}
                  </p>
                )}
                <div className="directory-card-latest">
                  {latest ? (
                    <>
                      <div className="directory-card-metadata">
                        <span>Latest update</span>
                        {latest.publishedAt && (
                          <time dateTime={latest.publishedAt.toISOString()}>
                            {publicationDate.format(latest.publishedAt)}
                          </time>
                        )}
                      </div>
                      <Link
                        className="directory-update-link"
                        href={`/updates/${latest.slug}`}
                      >
                        {latest.title}
                      </Link>
                    </>
                  ) : (
                    <p>No published updates yet.</p>
                  )}
                </div>
                <div className="directory-card-footer">
                  <span>
                    {count} {count === 1 ? "update" : "updates"}
                  </span>
                  <Link
                    className="directory-changelog-link"
                    href={`/companies/${company.slug}`}
                    aria-label={`View changelog for ${company.name}`}
                  >
                    View changelog
                    <ChevronRightRounded fontSize="small" aria-hidden />
                  </Link>
                </div>
              </article>
            );
          })}
      </div>
    </div>
  );
}
