import type { AnchorHTMLAttributes } from "react";

interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  prefetch?: boolean;
}

export function AppLink({ prefetch: _prefetch, ...anchorProps }: AppLinkProps) {
  void _prefetch;
  return <a {...anchorProps} />;
}
