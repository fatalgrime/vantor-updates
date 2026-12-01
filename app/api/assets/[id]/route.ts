import { database } from "@/lib/db";
import { assets, companies } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { assetAccess, canReadAsset } from "@/lib/asset-access";

export const dynamic = "force-dynamic";
const cacheControl = "private, no-store";

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": cacheControl },
  });
}
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!process.env.DATABASE_URL || !/^[a-z0-9-]{1,80}$/.test(id))
    return notFound();
  const db = database();
  // A current company-logo reference makes the asset public. Fetch its bytes
  // in one database round trip rather than running the draft-image checks first.
  const [logo] = await db
    .select({ data: assets.data, mime: assets.mime })
    .from(assets)
    .innerJoin(companies, eq(companies.logo, `/api/assets/${id}`))
    .where(eq(assets.id, id))
    .limit(1);
  if (logo) return imageResponse(logo, true);
  const access = await assetAccess(id);
  if (!access || (!access.public && !canReadAsset(access, await currentUser())))
    return notFound();
  const [a] = await db
    .select({ data: assets.data, mime: assets.mime })
    .from(assets)
    .where(eq(assets.id, id));
  if (!a) return notFound();
  return imageResponse(a, access.companyLogo);
}

function imageResponse(
  a: { data: string; mime: string },
  companyLogo: boolean,
) {
  return new Response(Buffer.from(a.data, "base64"), {
    headers: {
      "Content-Type": a.mime,
      // Uploads receive new IDs, so replaced logos get a new URL automatically.
      "Cache-Control": companyLogo
        ? "private, max-age=86400, immutable"
        : cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
