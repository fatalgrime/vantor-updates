"use client";
import { SiteLink as Link } from "@/components/site-link";
import PushPinOutlined from "@mui/icons-material/PushPinOutlined";
import type { Company, Entry } from "@/lib/schema";
import Image from "next/image";
type UpdateCardEntry = Pick<
  Entry,
  | "slug"
  | "title"
  | "summary"
  | "category"
  | "version"
  | "publishedAt"
  | "featured"
  | "pinned"
>;
export const categoryColors: Record<string, string> = {
  "New Features": "green",
  Improvements: "blue",
  "Bug Fixes": "purple",
  Maintenance: "amber",
  Announcements: "teal",
};
export function CompanyIcon({
  company,
  size = 38,
}: {
  company: Company;
  size?: number;
}) {
  return (
    <span
      className="company-icon"
      style={{
        width: size,
        height: size,
        background: company.color + "15",
        color: company.color,
      }}
    >
      {company.logo ? (
        <Image
          src={company.logo}
          alt=""
          width={size}
          height={size}
          preload
          fetchPriority="high"
          unoptimized={!company.logo.startsWith("/api/assets/")}
        />
      ) : (
        company.initials
      )}
    </span>
  );
}
export function Badge({ category }: { category: string }) {
  return (
    <span className={`category-badge ${categoryColors[category] ?? "blue"}`}>
      <span />
      {category}
    </span>
  );
}
export function UpdateCard({
  entry,
  company,
  isNew = false,
}: {
  entry: UpdateCardEntry;
  company: Company;
  isNew?: boolean;
}) {
  return (
    <article className="update-card">
      <div className="card-top">
        <Link className="company-byline" href={`/companies/${company.slug}`}>
          <CompanyIcon company={company} size={32} />
          <span>{company.name}</span>
        </Link>
        <span className="card-version">
          {isNew && (
            <span className="new-update-label">
              New<span className="sr-only"> since your last visit</span>
            </span>
          )}
          {entry.pinned && (
            <PushPinOutlined
              sx={{ fontSize: 14 }}
              titleAccess="Pinned announcement"
            />
          )}
          {entry.featured && <span className="featured-label">Featured</span>}
          {entry.version && `v${entry.version}`}
        </span>
      </div>
      <Link href={`/updates/${entry.slug}`} className="card-title">
        <h3>{entry.title}</h3>
      </Link>
      <p>{entry.summary}</p>
      <div className="card-bottom">
        <Badge category={entry.category} />
        <time dateTime={entry.publishedAt?.toISOString()}>
          {entry.publishedAt?.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
        </time>
      </div>
    </article>
  );
}
