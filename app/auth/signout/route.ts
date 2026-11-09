import { cookieHeader, readerCookie } from "@/lib/reader-session";

export async function POST(req: Request) {
  const url = new URL(req.url);
  if (req.headers.get("origin") !== url.origin) return new Response("Forbidden", { status: 403 });
  const headers = new Headers({ Location: url.origin + "/", "Cache-Control": "no-store" });
  headers.append(
    "Set-Cookie",
    cookieHeader(readerCookie, "", { maxAge: 0, secure: url.protocol === "https:" }),
  );
  return new Response(null, { status: 303, headers });
}
