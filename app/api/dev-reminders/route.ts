import { runReminders } from "@/lib/reminders";

/** Local development only: runs the daily reminder job now (emails print to the server log). */
export async function POST(req: Request) {
  const url = new URL(req.url);
  if (!import.meta.env.DEV || !["127.0.0.1", "localhost"].includes(url.hostname))
    return new Response("Not found", { status: 404 });
  const at = url.searchParams.get("at");
  return Response.json(await runReminders(at ? new Date(at) : new Date()));
}
