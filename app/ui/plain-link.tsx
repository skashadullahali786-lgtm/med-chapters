import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Drop-in replacement for next/link that renders a normal <a>, so every navigation is a full
 * page load. The framework's client-side Link crashes in production builds ("e is not a
 * function"), which made links do nothing; plain links always work and pages render on the
 * server anyway.
 */
export default function Link({
  href,
  children,
  prefetch: _prefetch,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children?: ReactNode;
  prefetch?: boolean;
}) {
  void _prefetch;
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
