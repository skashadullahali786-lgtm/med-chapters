import Workspace from "./workspace";
import { getChatGPTUser } from "./chatgpt-auth";
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getChatGPTUser();
  const params = await searchParams;
  return (
    <Workspace
      user={user?.displayName || null}
      initialView={first(params.view)}
      initialSubject={first(params.subject)}
      initialSystem={first(params.system)}
    />
  );
}
