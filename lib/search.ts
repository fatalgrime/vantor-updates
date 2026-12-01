import { isVisible } from "./policy";
import type { Company, Entry } from "./schema";

export const searchMaxLength = 120;
export const searchPageSize = 20;

export function normalizeSearchText(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function searchPublicContent(
  query: string,
  companies: Company[],
  entries: Entry[],
  now = new Date(),
) {
  const phrase = normalizeSearchText(query.slice(0, searchMaxLength));
  if (!phrase) return { companies: [], updates: [] };
  const words = [...new Set(phrase.split(" "))];
  function score(fields: [string, number][]) {
    const searchable = fields.map(([text, weight]) => ({
      text: normalizeSearchText(text),
      weight,
    }));
    let total = 0;
    for (const word of words) {
      const weight = Math.max(
        0,
        ...searchable.map((field) =>
          field.text.includes(word) ? field.weight : 0,
        ),
      );
      if (!weight) return 0;
      total += weight;
    }
    return (
      total +
      searchable.reduce(
        (bonus, field) =>
          bonus + (field.text.includes(phrase) ? field.weight : 0),
        0,
      )
    );
  }

  const companyById = new Map(
    companies.map((company) => [company.id, company]),
  );
  const companyMatches = companies.map((company) => ({
    company,
    rank: score([
      [company.name, 8],
      [company.description, 3],
    ]),
  }));
  const updateMatches = entries.flatMap((entry) => {
    const company = companyById.get(entry.companyId);
    if (!company || !isVisible(entry.status, entry.publishedAt, now)) return [];
    const rank = score([
      [entry.title, 8],
      [company.name, 5],
      [entry.summary, 4],
      [entry.category, 3],
      [entry.version ?? "", 3],
      [entry.body, 1],
    ]);
    return rank ? [{ entry, company, rank }] : [];
  });
  return {
    companies: companyMatches
      .filter(({ rank }) => rank > 0)
      .sort(
        (a, b) =>
          b.rank - a.rank || a.company.name.localeCompare(b.company.name),
      )
      .map(({ company }) => company),
    updates: updateMatches.sort(
      (a, b) =>
        b.rank - a.rank ||
        b.entry.publishedAt!.getTime() - a.entry.publishedAt!.getTime(),
    ),
  };
}
