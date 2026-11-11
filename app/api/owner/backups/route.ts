import { getChatGPTUser } from "@/app/chatgpt-auth";
import { backupFile, keepBackups, listBackups, runBackup } from "@/lib/weekly-backup";

const noStore = { "Cache-Control": "private, no-store" };

/** Editors only: list weekly backups, or download one file (?date=YYYY-MM-DD&file=readers). */
export async function GET(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  if (!date)
    return Response.json({ keep: keepBackups, backups: await listBackups() }, { headers: noStore });
  const file = url.searchParams.get("file") ?? "manifest";
  const object = await backupFile(date, file);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      ...noStore,
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="med-chapters-${date}-${file}.json"`,
    },
  });
}

/** Editors only: make a backup now (same as the Sunday one). */
export async function POST(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    return Response.json(await runBackup(), { headers: noStore });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500, headers: noStore });
  }
}
