import type { Article } from "@/lib/content";

export function libraryPath(subject: string, system?: string) {
  const query = new URLSearchParams({ subject });
  if (system) query.set("system", system);
  return "/?" + query.toString();
}

export default function TopicNavigation({
  article,
  library,
}: {
  article: Article;
  library: Article[];
}) {
  const topics = library.filter((topic) => topic.subject === article.subject);
  const systems = [...new Set(topics.map((topic) => topic.system))];
  function links() {
    return (
      <nav aria-label="Subject topics">
        <a className="directory-subject" href={libraryPath(article.subject)}>
          {article.subject}
        </a>
        {systems.map((system) => (
          <div className="directory-system" key={system}>
            <a href={libraryPath(article.subject, system)}>{system}</a>
            <ul>
              {topics
                .filter((topic) => topic.system === system)
                .map((topic) => (
                  <li key={topic.slug}>
                    <a
                      href={"/topic/" + topic.slug}
                      aria-current={topic.slug === article.slug ? "page" : undefined}
                    >
                      {topic.topic}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>
    );
  }
  return (
    <aside className="topic-directory">
      <div className="desktop-directory">{links()}</div>
      <details className="mobile-directory">
        <summary>Topics</summary>
        {links()}
      </details>
    </aside>
  );
}
