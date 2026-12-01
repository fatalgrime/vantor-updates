export function PageSkeleton() {
  return (
    <div
      className="page-container page-skeleton"
      role="status"
      aria-label="Loading content"
    >
      <span className="sr-only">Loading content…</span>
      <div className="skeleton-heading" />
      <div className="skeleton-description" />
      <div className="skeleton-filters" />
      {[0, 1, 2].map((key) => (
        <div className="skeleton-card" key={key}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
