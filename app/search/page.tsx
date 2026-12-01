import { SiteLink as Link } from "@/components/site-link";
import { CompanyIcon, UpdateCard } from "@/components/update-card";
import { searchPublishedPage } from "@/lib/public-search";
import { searchMaxLength } from "@/lib/search";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import {
  ArrowBackRounded,
  ArrowForwardRounded,
  ChevronRightRounded,
  SearchOffRounded,
} from "@mui/icons-material";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search updates", robots: { index: false } };

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton variant="search" />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const query =
    typeof params.q === "string"
      ? params.q.slice(0, searchMaxLength).trim()
      : "";
  const requestedPage =
    typeof params.page === "string" ? Number(params.page) : 1;
  const { updates, companies, total, page, lastPage } =
    await searchPublishedPage(
      query,
      Number.isSafeInteger(requestedPage) ? Math.max(1, requestedPage) : 1,
    );
  const href = (number: number) =>
    `/search?${new URLSearchParams({ q: query, page: String(number) })}`;

  return (
    <div className="page-container overview-page search-page">
      <header className="page-heading search-heading">
        <h1>Search results</h1>
        {query && (
          <p>
            Results for <strong>“{query}”</strong>
          </p>
        )}
      </header>
      {!query && (
        <div className="empty-state feed-empty search-empty">
          <p>
            Enter a company name or a keyword in the search bar to find updates.
          </p>
        </div>
      )}
      {query && !companies.length && !updates.length && (
        <div className="empty-state feed-empty search-empty">
          <SearchOffRounded aria-hidden />
          <h2>No matching results</h2>
          <p>Try a different keyword or search for a company name.</p>
        </div>
      )}
      {companies.length > 0 && (
        <section className="search-section" aria-labelledby="search-companies">
          <div className="section-heading">
            <h2 id="search-companies">Companies</h2>
            <span>
              {companies.length} {companies.length === 1 ? "result" : "results"}
            </span>
          </div>
          <ul className="search-companies">
            {companies.map((company) => (
              <li key={company.id}>
                <Link href={`/companies/${company.slug}`}>
                  <CompanyIcon company={company} size={34} />
                  <span>
                    <strong>{company.name}</strong>
                    <span>{company.description}</span>
                  </span>
                  <ChevronRightRounded fontSize="small" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {updates.length > 0 && (
        <section className="search-section" aria-labelledby="search-updates">
          <div className="section-heading">
            <h2 id="search-updates">Published updates</h2>
            <span>
              {total} {total === 1 ? "result" : "results"}
            </span>
          </div>
          <div className="updates-grid">
            {updates.map(({ entry, company }) => (
              <UpdateCard key={entry.id} entry={entry} company={company} />
            ))}
          </div>
          {lastPage > 1 && (
            <nav className="search-pagination" aria-label="Search result pages">
              {page > 1 && (
                <Link href={href(page - 1)} rel="prev">
                  <ArrowBackRounded fontSize="small" />
                  Previous page
                </Link>
              )}
              <span>
                Page {page} of {lastPage}
              </span>
              {page < lastPage && (
                <Link href={href(page + 1)} rel="next">
                  Next page
                  <ArrowForwardRounded fontSize="small" />
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
