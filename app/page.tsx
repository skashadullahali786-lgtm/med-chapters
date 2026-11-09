import Workspace from "./workspace";
import { getViewer, summarize } from "./viewer";
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const viewer = summarize(await getViewer());
  const params = await searchParams;
  return (
    <Workspace
      viewer={viewer}
      initialView={first(params.view)}
      initialSubject={first(params.subject)}
      initialSystem={first(params.system)}
    />
  );
}
