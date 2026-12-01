import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  or,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { database } from "./db";
import { publishedEntryCondition } from "./data";
import { sampleCompanies, sampleEntries } from "./sample";
import { companies, entries } from "./schema";
import {
  normalizeSearchText,
  searchMaxLength,
  searchPageSize,
  searchPublicContent,
} from "./search";
import { normalizedSearchText } from "./search-sql";

export async function searchPublishedPage(
  query: string,
  requestedPage: number,
) {
  const phrase = normalizeSearchText(query.slice(0, searchMaxLength));
  if (!phrase)
    return { companies: [], updates: [], total: 0, page: 1, lastPage: 1 };

  function pagination(total: number) {
    const lastPage = Math.max(1, Math.ceil(total / searchPageSize));
    return { total, page: Math.min(requestedPage, lastPage), lastPage };
  }

  if (!process.env.DATABASE_URL) {
    const matches = searchPublicContent(query, sampleCompanies, sampleEntries);
    const result = pagination(matches.updates.length);
    const offset = (result.page - 1) * searchPageSize;
    return {
      ...result,
      companies: matches.companies,
      updates: matches.updates.slice(offset, offset + searchPageSize),
    };
  }

  const db = database();
  const words = [...new Set(phrase.split(" "))].sort(
    (a, b) => b.length - a.length,
  );
  const text = normalizedSearchText(
    entries.title,
    entries.summary,
    entries.category,
    entries.version,
    entries.body,
  );
  const companyName = normalizedSearchText(companies.name);
  const companyDescription = normalizedSearchText(companies.description);
  const match = (field: SQLWrapper, term: string) =>
    sql`${field} like ${`%${term}%`}`;
  const boost = (field: SQLWrapper, term: string, weight: number) =>
    sql`case when ${match(field, term)} then ${weight}::int else 0 end`;
  const companyRank = sql`${boost(companyName, phrase, 8)} + ${boost(companyDescription, phrase, 3)}`;
  const entryRank = sql`(${boost(normalizedSearchText(entries.title), phrase, 12)} + ${boost(companyName, phrase, 7)} + ${boost(normalizedSearchText(entries.summary), phrase, 4)} + ${boost(text, phrase, 1)})`;
  const now = new Date();

  // Use the longest term to narrow candidates by indexed entry text or company name.
  const [first, ...remaining] = words;
  const candidateIds = db
    .select({ id: entries.id })
    .from(entries)
    .where(and(publishedEntryCondition(now), match(text, first)))
    .union(
      db
        .select({ id: entries.id })
        .from(entries)
        .innerJoin(companies, eq(entries.companyId, companies.id))
        .where(and(publishedEntryCondition(now), match(companyName, first))),
    );
  const where = and(
    inArray(entries.id, candidateIds),
    ...remaining.map((word) => or(match(text, word), match(companyName, word))),
  );
  const [companyMatches, [entryCount]] = await Promise.all([
    db
      .select()
      .from(companies)
      .where(
        and(
          ...words.map((word) =>
            or(match(companyName, word), match(companyDescription, word)),
          ),
        ),
      )
      .orderBy(
        desc(sql`(${companyRank})`),
        asc(companies.name),
        asc(companies.id),
      ),
    db
      .select({ total: count() })
      .from(entries)
      .innerJoin(companies, eq(companies.id, entries.companyId))
      .where(where),
  ]);
  const result = pagination(entryCount.total);
  const updates = result.total
    ? await db
        .select({
          entry: {
            id: entries.id,
            slug: entries.slug,
            title: entries.title,
            summary: entries.summary,
            category: entries.category,
            version: entries.version,
            publishedAt: entries.publishedAt,
            featured: entries.featured,
            pinned: entries.pinned,
          },
          company: companies,
        })
        .from(entries)
        .innerJoin(companies, eq(companies.id, entries.companyId))
        .where(where)
        .orderBy(desc(entryRank), desc(entries.publishedAt), asc(entries.id))
        .limit(searchPageSize)
        .offset((result.page - 1) * searchPageSize)
    : [];
  return { ...result, companies: companyMatches, updates };
}
