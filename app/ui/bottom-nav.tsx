import { BarChart3, Bookmark, Home, Layers, Timer } from "lucide-react";

export type Tab = "home" | "test" | "revision" | "saved" | "progress";

const tabs: { id: Tab; label: string; href: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", href: "/", icon: Home },
  { id: "test", label: "Mock test", href: "/test", icon: Timer },
  { id: "revision", label: "Revision", href: "/?view=revision", icon: Layers },
  { id: "saved", label: "Saved", href: "/?view=saved", icon: Bookmark },
  { id: "progress", label: "Progress", href: "/progress", icon: BarChart3 },
];

/** Thumb-reachable main navigation on phones; the top menu covers wider screens. */
export default function BottomNav({ current }: { current?: Tab }) {
  return (
    <nav className="bottom-nav" aria-label="App navigation">
      {tabs.map(({ id, label, href, icon: Icon }) => (
        <a key={id} href={href} aria-current={current === id ? "page" : undefined}>
          <Icon size={20} aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
