import { SiteLink as Link } from "@/components/site-link";
import { notFound } from "next/navigation";
import { findPublicUpdate, relatedPublicUpdates } from "@/lib/data";
import { UpdateCard } from "@/components/update-card";
import { UpdateArticle } from "@/components/update-article";
import Button from "@mui/material/Button";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const e = (await findPublicUpdate(slug))?.entry;
  return { title: e?.title ?? "Update not found", description: e?.summary };
}
export default async function Detail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await findPublicUpdate(slug);
  if (!result) notFound();
  const { entry: e, company: c } = result;
  const related = await relatedPublicUpdates(c.id, e.id);
  return (
    <div className="page-container detail-page">
      <Button
        component={Link}
        className="page-back-button"
        href={`/companies/${c.slug}`}
        variant="outlined"
        size="small"
        startIcon={<ArrowBackRounded />}
        aria-label={`Back to changelog for ${c.name}`}
      >
        Back to changelog
      </Button>
      <UpdateArticle entry={e} company={c} />
      {related.length > 0 && (
        <section aria-labelledby="related-updates">
          <h2 id="related-updates" className="related-heading">
            More from {c.name}
          </h2>
          <div className="updates-grid">
            {related.map((x) => (
              <UpdateCard key={x.id} entry={x} company={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
