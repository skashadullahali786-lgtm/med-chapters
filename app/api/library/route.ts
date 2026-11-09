import { getDb } from "@/db";
import { articles, revisions } from "@/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { articleSchema } from "@/lib/content";
import { reviewSuggestionsSchema } from "@/lib/review-suggestions";
import { articleQualityIssues, clinicalEvidenceIssues } from "@/lib/article-import";
import { articleEvidenceSchema, sourceRetrievalSchema } from "@/lib/article-evidence";
import { publishedLibrary } from "@/lib/server-article";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getViewer } from "@/app/viewer";
import { gateArticle } from "@/lib/gating";
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("view") === "published") {
    // Approved chapters are public; each is trimmed on the server to what this reader may see.
    const viewer = await getViewer();
    return Response.json(
      (await publishedLibrary()).map((article) => gateArticle(article, viewer.tier)),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (!(await getChatGPTUser()))
    return Response.json({ error: "Sign in required" }, { status: 401 });
  const rows = await getDb().select().from(articles);
  return Response.json(
    rows.map((r) => ({
      assignedReviewer: "",
      reviewDueAt: "",
      ...JSON.parse(r.data),
      id: r.id,
      status: r.status,
      version: r.version,
      updatedAt: r.updatedAt,
      reviewer: r.reviewer,
      reviewedAt: r.reviewedAt,
    })),
  );
}
export async function POST(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > 800000)
    return Response.json({ error: "Import too large" }, { status: 413 });
  try {
    const text = await req.text();
    if (new TextEncoder().encode(text).length > 800000)
      return Response.json({ error: "Import too large" }, { status: 413 });
    const raw = JSON.parse(text) as Record<string, unknown>;
    const data = articleSchema.parse(raw);
    const evidence = articleEvidenceSchema.parse(raw.evidence ?? []);
    const retrieval = sourceRetrievalSchema.parse(raw.retrieval ?? []);
    const suggestions = reviewSuggestionsSchema.parse(raw.suggestions ?? []);
    const original = raw.originalImport;
    if (
      original !== undefined &&
      (raw.id ||
        typeof original !== "string" ||
        !original.trim() ||
        new TextEncoder().encode(original).length > 100000)
    )
      throw Error("Invalid original import.");
    const db = getDb();
    const status = String(raw.status || "draft");
    if (!["draft", "review", "published"].includes(status)) throw Error("Invalid status");
    const existing = raw.id
      ? (
          await db
            .select()
            .from(articles)
            .where(eq(articles.id, String(raw.id)))
        )[0]
      : null;
    if (raw.id && !existing) return Response.json({ error: "Article not found" }, { status: 404 });
    if (existing?.status === "deleted")
      return Response.json({ error: "Restore this article before editing." }, { status: 409 });
    if (existing?.reviewedAt && existing.slug !== data.slug)
      throw Error("Keep the URL of an approved chapter while revising it.");
    if (existing && existing.version !== raw.version)
      return Response.json({ error: "This draft changed. Reload before saving." }, { status: 409 });
    if (
      status === "published" &&
      (!existing ||
        existing.status !== "review" ||
        raw.reviewConfirmed !== true ||
        data.references.length === 0 ||
        data.mcqs.length < 3)
    )
      throw Error(
        "Submit for review, verify references and at least 3 questions, then confirm medical review.",
      );
    if (status === "published" && existing) {
      const submitted = articleSchema.parse(JSON.parse(existing.data));
      const { assignedReviewer: _reviewer, reviewDueAt: _due, ...currentContent } = data;
      const {
        assignedReviewer: _submittedReviewer,
        reviewDueAt: _submittedDue,
        ...submittedContent
      } = submitted;
      if (JSON.stringify(currentContent) !== JSON.stringify(submittedContent))
        throw Error("Save these changes as a draft and submit them for review.");
      const [submittedRevision] = await db
        .select({ data: revisions.data })
        .from(revisions)
        .where(eq(revisions.articleId, existing.id))
        .orderBy(desc(revisions.createdAt))
        .limit(1);
      const snapshot = submittedRevision ? JSON.parse(submittedRevision.data) : {};
      const previousEvidence = articleEvidenceSchema.parse(snapshot.evidence ?? []);
      const previousRetrieval = sourceRetrievalSchema.parse(snapshot.retrieval ?? []);
      const previousSuggestions = reviewSuggestionsSchema.parse(snapshot.suggestions ?? []);
      const proposals = (entries: typeof suggestions) =>
        entries.map(({ id, location, finding, proposedChange }) => ({
          id,
          location,
          finding,
          proposedChange,
        }));
      if (JSON.stringify(proposals(suggestions)) !== JSON.stringify(proposals(previousSuggestions)))
        throw Error("Submit new review suggestions before publishing.");
      if (suggestions.some((entry) => entry.decision === "Pending"))
        throw Error("Resolve all review suggestions before publishing.");
      if (JSON.stringify(retrieval) !== JSON.stringify(previousRetrieval))
        throw Error("Submit source retrieval changes for review.");
      if (
        JSON.stringify(
          evidence.map(({ claim, source, locator }) => ({ claim, source, locator })),
        ) !==
        JSON.stringify(
          previousEvidence.map(({ claim, source, locator }) => ({ claim, source, locator })),
        )
      )
        throw Error("Submit changes to claim evidence for review.");
      if (evidence.some((entry) => entry.status !== "Verified"))
        throw Error("Resolve the claim evidence findings before publishing.");
    }
    if (status === "published") {
      const issues = [...articleQualityIssues(data), ...clinicalEvidenceIssues(data, evidence)];
      if (issues.length) return Response.json({ error: issues[0] }, { status: 400 });
    }
    if (
      status === "published" &&
      [
        data.body,
        data.summary,
        ...data.pearls,
        ...data.mcqs.flatMap((q) => [q.clue, q.trap, q.takeaway, ...q.explanations]),
      ].some((text) => text.includes("[citation needed]"))
    )
      throw Error("Replace missing citations before publishing.");
    const id = existing?.id || crypto.randomUUID();
    const now = new Date().toISOString();
    if (status === "published" && !data.reviewDueAt)
      data.reviewDueAt = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
    const row = {
      slug: data.slug,
      title: data.title,
      subject: data.subject,
      status,
      data: JSON.stringify(data),
      version: (existing?.version || 0) + 1,
      reviewer: status === "published" ? user.displayName : (existing?.reviewer ?? null),
      reviewedAt: status === "published" ? now : (existing?.reviewedAt ?? null),
      updatedAt: now,
    };
    const revision = {
      id: crypto.randomUUID(),
      articleId: id,
      data: JSON.stringify({
        ...row,
        article: data,
        evidence,
        retrieval,
        suggestions,
        ...(typeof original === "string" ? { originalImport: original } : {}),
      }),
      actor: user.userId,
      createdAt: now,
    };
    if (existing) {
      const match = and(eq(articles.id, id), eq(articles.version, existing.version));
      const [, result] = await db.batch([
        db
          .insert(revisions)
          .select(
            sql`SELECT ${revision.id}, ${id}, ${revision.data}, ${revision.actor}, ${now} FROM articles WHERE ${match}`,
          ),
        db.update(articles).set(row).where(match).returning(),
      ]);
      if (!result.length)
        return Response.json({ error: "Draft changed; reload." }, { status: 409 });
    } else {
      await db.batch([
        db.insert(articles).values({ id, ...row }),
        db.insert(revisions).values(revision),
      ]);
    }
    return Response.json({ ...data, id, ...row, data: undefined });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 400 },
    );
  }
}

export async function PATCH(req: Request) {
  if (!(await getChatGPTUser()))
    return Response.json({ error: "Sign in required" }, { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin) {
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  }

  const input = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (
    typeof input?.id !== "string" ||
    !Number.isSafeInteger(input.version) ||
    (input.action !== "delete" && input.action !== "restore")
  ) {
    return Response.json({ error: "Invalid article action" }, { status: 400 });
  }

  const db = getDb();
  const [article] = await db.select().from(articles).where(eq(articles.id, input.id));
  if (!article) return Response.json({ error: "Article not found" }, { status: 404 });
  const restoring = input.action === "restore";
  if (article.version !== input.version || restoring !== (article.status === "deleted")) {
    return Response.json({ error: "This article changed. Reload and try again." }, { status: 409 });
  }

  const [updated] = await db
    .update(articles)
    .set({
      status: restoring ? "draft" : "deleted",
      version: article.version + 1,
      updatedAt: new Date().toISOString(),
      ...(restoring ? { reviewer: null, reviewedAt: null } : {}),
    })
    .where(and(eq(articles.id, article.id), eq(articles.version, article.version)))
    .returning();
  if (!updated)
    return Response.json({ error: "This article changed. Reload and try again." }, { status: 409 });
  return Response.json({ status: updated.status });
}
