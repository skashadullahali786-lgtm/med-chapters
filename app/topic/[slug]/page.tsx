import { brandName } from "@/lib/brand";
import { notFound } from "next/navigation";
import { publishedArticle as getArticle } from "@/lib/server-article";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import Workspace from "@/app/workspace";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug);
  return { title: a ? `${a.title} · ${brandName}` : "Topic not found", description: a?.summary };
}
export default async function Topic({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const user = await getChatGPTUser();
  return <Workspace initialArticle={a} user={user?.displayName || null} />;
}
