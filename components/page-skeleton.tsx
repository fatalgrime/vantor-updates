type SkeletonVariant = "overview" | "directory" | "search";

export function PageSkeleton({
  variant = "overview",
}: {
  variant?: SkeletonVariant;
}) {
  return (
    <div
      className={`page-container page-skeleton page-skeleton-${variant}`}
      role="status"
      aria-label="Loading content"
    >
      <span className="sr-only">Loading content…</span>
      <div className="skeleton-page-heading" aria-hidden="true">
        <div className="skeleton-heading" />
        <div className="skeleton-description" />
      </div>
      {variant === "overview" && (
        <div className="skeleton-overview-layout" aria-hidden="true">
          <section>
            <div className="skeleton-section-heading" />
            <div className="skeleton-company-list">
              {[0, 1, 2, 3].map((key) => (
                <div className="skeleton-company-row" key={key}>
                  <span className="skeleton-company-icon" />
                  <span className="skeleton-company-copy">
                    <span />
                    <span />
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section>
            <div className="skeleton-section-heading" />
            <div className="skeleton-feed-panel">
              <div className="skeleton-filter-grid">
                {[0, 1, 2, 3].map((key) => (
                  <span key={key} />
                ))}
              </div>
              <div className="skeleton-update-list">
                {[0, 1, 2].map((key) => (
                  <SkeletonUpdateCard key={key} />
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
      {variant === "directory" && (
        <div className="skeleton-directory-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((key) => (
            <div className="skeleton-directory-card" key={key}>
              <div className="skeleton-directory-title">
                <span className="skeleton-company-icon" />
                <span />
              </div>
              <span className="skeleton-directory-copy" />
              <span className="skeleton-directory-copy short" />
            </div>
          ))}
        </div>
      )}
      {variant === "search" && (
        <section className="skeleton-search-results" aria-hidden="true">
          <div className="skeleton-section-heading" />
          <div className="skeleton-update-list">
            {[0, 1, 2].map((key) => (
              <SkeletonUpdateCard key={key} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SkeletonUpdateCard() {
  return (
    <div className="skeleton-update-card">
      <span className="skeleton-update-byline" />
      <span className="skeleton-update-title" />
      <span className="skeleton-update-copy" />
      <span className="skeleton-update-meta" />
    </div>
  );
}
