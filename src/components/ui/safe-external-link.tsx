import type { ComponentPropsWithoutRef } from 'react';
import { safeWebUrl } from '@/lib/safe-url';

type Props = Omit<ComponentPropsWithoutRef<'a'>, 'href' | 'target' | 'rel'> & { href: string };

/** Keep legacy invalid references readable, but never make them actionable. */
export function SafeExternalLink({ href, children, className, ...props }: Props) {
  const safeHref = safeWebUrl(href);
  if (!safeHref) {
    return <span className={className} aria-disabled="true" title="Link unavailable">{children}<span className="sr-only">Link unavailable</span></span>;
  }
  return <a {...props} className={className} href={safeHref} target="_blank" rel="noopener noreferrer">{children}</a>;
}
