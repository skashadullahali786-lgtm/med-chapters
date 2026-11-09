import Workspace from "./workspace";
import { getViewer, summarize } from "./viewer";
import { publishedLibrary } from "@/lib/server-article";
import { homeData } from "@/lib/home";
import { readerHome, weeklyAnswers } from "@/lib/reader-home";
import { brandName, brandTagline, siteUrl } from "@/lib/brand";
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Who runs the site and its logo, so search engines can show the brand.
const structured = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": siteUrl + "/#organization",
      name: brandName,
      url: siteUrl,
      logo: siteUrl + "/icon-512.png",
      email: "medchapters@gmail.com",
    },
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      name: brandName,
      url: siteUrl,
      description: brandTagline,
      publisher: { "@id": siteUrl + "/#organization" },
      inLanguage: "en",
    },
  ],
};

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const full = await getViewer();
  const viewer = summarize(full);
  const params = await searchParams;
  const home = homeData(await publishedLibrary());
  if (full.id) home.reader = await readerHome(full.id, home.daily);
  home.weeklyAnswers = await weeklyAnswers();
  return (
    <>
      <Workspace
        viewer={viewer}
        home={home}
        initialView={first(params.view)}
        initialSubject={first(params.subject)}
        initialSystem={first(params.system)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
