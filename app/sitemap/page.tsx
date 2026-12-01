import type { Metadata } from "next";
import { SiteLink as Link } from "@/components/site-link";
import { companyDirectoryData } from "@/lib/data";

export const metadata: Metadata = {
  title: "Sitemap",
  description: "Browse public pages, companies, and published updates on Vantor Updates.",
};

export default async function SitemapPage() {
  const { companies, entries } = await companyDirectoryData();
  const entriesByCompany = new Map<string, typeof entries>();
  for (const entry of entries) {
    const companyEntries = entriesByCompany.get(entry.companyId) ?? [];
    companyEntries.push(entry);
    entriesByCompany.set(entry.companyId, companyEntries);
  }

  return (
    <article className="page-container policy-page sitemap-page">
      <header className="policy-heading">
        <h1>Sitemap</h1>
        <p>Browse all public pages, company changelogs, and published updates.</p>
      </header>

      <section aria-labelledby="sitemap-pages">
        <h2 id="sitemap-pages">Pages</h2>
        <ul className="sitemap-links">
          <li><Link href="/">Home</Link></li>
          <li><Link href="/companies">Companies</Link></li>
          <li><Link href="/search">Search updates</Link></li>
          <li><Link href="/sitemap">Sitemap</Link></li>
          <li><Link href="/terms">Terms of Service</Link></li>
          <li><Link href="/privacy">Privacy Policy</Link></li>
        </ul>
      </section>

      <section aria-labelledby="sitemap-companies">
        <h2 id="sitemap-companies">Companies and updates</h2>
        {!companies.length ? (
          <p>Company pages will appear here when available.</p>
        ) : (
          <ul className="sitemap-companies">
            {[...companies]
              .sort((a, b) => a.name.localeCompare(b.name, "en"))
              .map((company) => (
                <li key={company.id}>
                  <Link href={`/companies/${company.slug}`}>{company.name}</Link>
                  {entriesByCompany.get(company.id)?.length ? (
                    <ul>
                      {entriesByCompany
                        .get(company.id)!
                        .map((entry) => (
                          <li key={entry.slug}>
                            <Link href={`/updates/${entry.slug}`}>
                              {entry.title}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </li>
              ))}
          </ul>
        )}
      </section>
    </article>
  );
}
