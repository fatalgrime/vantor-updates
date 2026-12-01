import type { Company, Entry } from "@/lib/schema";
import { Markdown } from "./markdown";
import { Badge, CompanyIcon } from "./update-card";

type ArticleEntry = Pick<
  Entry,
  "title" | "summary" | "body" | "category" | "version" | "publishedAt"
>;

export function UpdateArticle({
  entry,
  company,
}: {
  entry: ArticleEntry;
  company?: Company;
}) {
  return (
    <article className="detail-article">
      <header className="detail-header">
        <div className="detail-topline">
          {company && (
            <div className="company-byline">
              <CompanyIcon company={company} size={40} />
              <span>{company.name}</span>
            </div>
          )}
          <div className="detail-meta">
            <Badge category={entry.category} />
            {entry.version && <span>v{entry.version}</span>}
            {entry.publishedAt && (
              <time dateTime={entry.publishedAt.toISOString()}>
                {entry.publishedAt.toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
            )}
          </div>
        </div>
        <h1>{entry.title}</h1>
        {entry.summary && <p className="detail-summary">{entry.summary}</p>}
      </header>
      <div className="detail-body">
        <Markdown body={entry.body} />
      </div>
    </article>
  );
}
