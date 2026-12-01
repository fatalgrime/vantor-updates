import { notFound } from "next/navigation";
import { companyChangelog, findPublicCompany } from "@/lib/data";
import { Feed } from "@/components/feed";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const c = await findPublicCompany(slug);
  return {
    title: c ? `${c.name} changelog` : "Company not found",
    description: c?.description,
  };
}
export default async function CompanyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const company = await findPublicCompany(slug);
  if (!company) notFound();
  const data = await companyChangelog(company.id);
  return <Feed {...data} companies={[company]} company={company} />;
}
