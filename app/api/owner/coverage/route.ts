import { getDb } from "@/db";
import { articles } from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { subjects } from "@/lib/content";
import { coveringChapters, syllabusTopics } from "@/lib/syllabus";

/** Editors only: the topic checklist per subject, with the chapters (any status) covering each. */
export async function GET() {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  const rows = await getDb()
    .select({
      slug: articles.slug,
      title: articles.title,
      subject: articles.subject,
      status: articles.status,
      data: articles.data,
    })
    .from(articles);
  const chapters = rows.map((row) => {
    const data = JSON.parse(row.data) as { topic?: string; subtopic?: string };
    return {
      slug: row.slug,
      title: row.title,
      subject: row.subject,
      status: row.status,
      text: [row.title, data.topic, data.subtopic].filter(Boolean).join(" "),
    };
  });
  return Response.json(
    subjects.map((subject) => ({
      subject,
      chapters: chapters.filter((chapter) => chapter.subject === subject).length,
      topics: syllabusTopics(subject).map((topic) => ({
        name: topic.name,
        chapters: coveringChapters(subject, topic, chapters).map(({ slug, title, status }) => ({
          slug,
          title,
          status,
        })),
      })),
    })),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
