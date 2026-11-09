import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { readers } from "@/db/schema";
import { getChatGPTUser } from "./chatgpt-auth";
import { readerCookie, usableSecret, verifySession } from "@/lib/reader-session";
import type { Tier } from "@/lib/plans";

/** Who is looking at the page. Editors come from Cloudflare Access; readers from a signed cookie. */
export type Viewer = {
  kind: "editor" | "reader" | "visitor";
  tier: Tier;
  /** Owner id for progress, cards and attempts. Absent for visitors. */
  id?: string;
  name: string;
  email?: string;
  premiumUntil?: string | null;
};

export type ViewerSummary = Pick<Viewer, "kind" | "tier" | "name" | "email" | "premiumUntil">;

const devSecret = "local-development-only-reader-session-secret";

export function sessionSecret() {
  return usableSecret(env.MED_SESSION_SECRET) ?? (import.meta.env.DEV ? devSecret : null);
}

export async function getViewer(): Promise<Viewer> {
  const editor = await getChatGPTUser();
  if (editor)
    return {
      kind: "editor",
      tier: "editor",
      id: editor.userId,
      name: editor.displayName,
      email: editor.email,
    };
  const secret = sessionSecret();
  const readerId = secret
    ? await verifySession(secret, (await cookies()).get(readerCookie)?.value)
    : null;
  if (readerId) {
    const row = (await getDb().select().from(readers).where(eq(readers.id, readerId)))[0];
    if (row) {
      const premium =
        row.plan === "premium" && !!row.premiumUntil && Date.parse(row.premiumUntil) > Date.now();
      return {
        kind: "reader",
        tier: premium ? "premium" : "free",
        id: "reader:" + row.id,
        name: row.name || row.email.split("@")[0],
        email: row.email,
        premiumUntil: premium ? row.premiumUntil : null,
      };
    }
  }
  return { kind: "visitor", tier: "visitor", name: "" };
}

export const summarize = ({ kind, tier, name, email, premiumUntil }: Viewer): ViewerSummary => ({
  kind,
  tier,
  name,
  email,
  premiumUntil,
});
