import { ActionError } from "./action-result";
import "server-only";
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { createHash, randomUUID } from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { after } from "next/server";
import { database } from "./db";
import { users, memberships, attempts, accountSessions } from "./schema";
import { roles } from "./policy";
import { approximateCountry, describeDevice } from "./session-display";
import { revokeAccountSessions } from "./session-store";

function sessionId(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

async function sessionAccount(token: { sub?: string; sid?: unknown }) {
  if (
    !process.env.DATABASE_URL ||
    !token.sub ||
    typeof token.sid !== "string" ||
    !/^[\da-f-]{36}$/.test(token.sid)
  )
    return null;
  const id = sessionId(token.sid);
  const db = database();
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      nameChangedAt: users.nameChangedAt,
      email: users.email,
      role: users.role,
      sessionVersion: users.sessionVersion,
      expiresAt: accountSessions.expiresAt,
      lastActiveAt: accountSessions.lastActiveAt,
    })
    .from(accountSessions)
    .innerJoin(
      users,
      and(
        eq(users.id, accountSessions.userId),
        eq(users.sessionVersion, accountSessions.version),
        eq(users.active, true),
      ),
    )
    .where(
      and(
        eq(accountSessions.id, id),
        eq(accountSessions.userId, token.sub),
        gt(accountSessions.expiresAt, sql`now()`),
      ),
    );
  if (!row || !roles.some((role) => role === row.role)) return null;
  if (Date.now() - row.lastActiveAt.getTime() >= 5 * 60_000) {
    after(async () => {
      try {
        await db
          .update(accountSessions)
          .set({ lastActiveAt: sql`now()` })
          .where(
            and(
              eq(accountSessions.id, id),
              lte(
                accountSessions.lastActiveAt,
                sql`now() - interval '5 minutes'`,
              ),
            ),
          );
      } catch {
        console.error("Could not update session activity.");
      }
    });
  }
  return { ...row, sessionId: id };
}
export async function throttle(key: string, limit = 10) {
  const db = database();
  const id = createHash("sha256").update(key).digest("hex");
  const [row] = await db
    .insert(attempts)
    .values({ key: id, count: 1, expiresAt: new Date(Date.now() + 15 * 60000) })
    .onConflictDoUpdate({
      target: attempts.key,
      set: {
        count: sql`case when ${attempts.expiresAt}<now() then 1 else ${attempts.count}+1 end`,
        expiresAt: sql`case when ${attempts.expiresAt}<now() then now()+interval '15 minutes' else ${attempts.expiresAt} end`,
      },
    })
    .returning();
  if (row.count > limit)
    throw new ActionError("Too many attempts. Try again in 15 minutes.");
}
export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  logger: {
    error(code) {
      console.error("Authentication error:", code);
    },
  },
  session: { strategy: "jwt", maxAge: 30 * 86400 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "Vantor",
      credentials: { email: {}, password: {}, remember: {} },
      async authorize(c, req) {
        if (
          !c?.email ||
          !c.password ||
          !process.env.DATABASE_URL ||
          !process.env.NEXTAUTH_SECRET ||
          Buffer.byteLength(c.password, "utf8") > 72
        )
          return null;
        try {
          const email = c.email.trim().toLowerCase();
          if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email))
            return null;
          await throttle(`login:${email}`);
          const [u] = await database()
            .select()
            .from(users)
            .where(eq(users.email, email));
          const valid = await compare(
            c.password,
            u?.passwordHash ??
              "$2b$12$k7alixWWNKBdbVJGP78RqOqLe2eiLtSbHXYmpD.Ld39E0D.w0lAOu",
          );
          if (!u || !valid || !u.active) return null;
          const sid = randomUUID();
          const db = database();
          const requestHeaders = req.headers ?? {};
          await db.batch([
            db
              .delete(accountSessions)
              .where(
                and(
                  eq(accountSessions.userId, u.id),
                  lte(accountSessions.expiresAt, sql`now()`),
                ),
              ),
            db.insert(accountSessions).values({
              id: sessionId(sid),
              userId: u.id,
              version: u.sessionVersion,
              ...describeDevice(requestHeaders["user-agent"] ?? ""),
              country: approximateCountry(
                requestHeaders["x-vercel-ip-country"],
                process.env.VERCEL === "1",
              ),
              expiresAt: new Date(
                Date.now() + (c.remember === "true" ? 30 : 1) * 86400000,
              ),
            }),
          ]);
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            sid,
          };
        } catch (error) {
          if (error instanceof ActionError) throw error;
          console.error("Could not complete staff sign-in.");
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user && "sid" in user) token.sid = user.sid;
      return token;
    },
    async session({ session, token }) {
      const account = await sessionAccount(token);
      if (!account) return null as unknown as typeof session;
      return {
        user: { name: account.name, email: account.email },
        expires: account.expiresAt.toISOString(),
      };
    },
  },
  events: {
    async signOut({ token }) {
      if (
        typeof token?.sid !== "string" ||
        !token.sub ||
        !process.env.DATABASE_URL
      )
        return;
      await revokeAccountSessions(
        token.sub,
        sessionId(token.sid),
        "single",
        sessionId(token.sid),
      );
    },
  },
};

const internalAuthOptions: NextAuthOptions = {
  ...authOptions,
  callbacks: {
    ...authOptions.callbacks,
    async session({ session, token }) {
      const account = await sessionAccount(token);
      return account
        ? { ...session, account }
        : (null as unknown as typeof session);
    },
  },
};

export async function currentUser() {
  if (!process.env.DATABASE_URL || !process.env.NEXTAUTH_SECRET) return null;
  const s = (await getServerSession(internalAuthOptions)) as {
    account?: Awaited<ReturnType<typeof sessionAccount>>;
  } | null;
  const u = s?.account;
  if (!u) return null;
  const ms = await database()
    .select()
    .from(memberships)
    .where(eq(memberships.userId, u.id));
  return { ...u, companyIds: ms.map((m) => m.companyId) };
}
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new ActionError("Please sign in to continue.");
  return u;
}
