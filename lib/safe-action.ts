import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ActionError, type ActionResult } from "./action-result";
import { requireUser } from "./auth";
import { database } from "./db";
import { activity, companies } from "./schema";
import { activityFailures } from "./activity-details";

export type StaffActor = Awaited<ReturnType<typeof requireUser>>;
export type ActivityCompany = (id: string | undefined) => void;

export async function safeAction<T>(
  operation: keyof typeof activityFailures,
  fn: (actor: StaffActor, identifyCompany: ActivityCompany) => Promise<T>,
): Promise<ActionResult<T>> {
  let actor: StaffActor | undefined;
  let company: string | undefined;
  try {
    actor = await requireUser();
    return {
      ok: true,
      value: await fn(actor, (id) => {
        company = id;
      }),
    };
  } catch (error) {
    if (actor && actor.role !== "viewer") {
      const reason =
        error instanceof z.ZodError
          ? "validation"
          : error instanceof ActionError
            ? "rejected"
            : "unexpected";
      try {
        const db = database();
        const [scope] =
          company &&
          (actor.role === "super_admin" || actor.companyIds.includes(company))
            ? await db
                .select({ id: companies.id })
                .from(companies)
                .where(eq(companies.id, company))
            : [];
        await db.insert(activity).values({
          id: randomUUID(),
          userId: actor.id,
          companyId: scope?.id,
          action: activityFailures[operation],
          snapshot: JSON.stringify({ reason }),
        });
        revalidatePath("/admin");
      } catch {
        console.error("Could not record a staff activity error.");
      }
    }
    if (error instanceof ActionError)
      return { ok: false, error: error.message };
    if (error instanceof z.ZodError)
      return {
        ok: false,
        error: error.issues
          .map((i) => `${i.path.join(".") || "Input"}: ${i.message}`)
          .join("; "),
      };
    console.error(
      "A staff action failed:",
      error instanceof Error ? error.name : "Unknown error",
    );
    return {
      ok: false,
      error:
        "Unable to complete this request. Please try again or contact your administrator.",
    };
  }
}
