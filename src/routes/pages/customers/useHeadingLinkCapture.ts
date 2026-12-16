import type { MouseEvent as ReactMouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * The IWA ScreenHeading renders its items as plain anchors, which would trigger a full page
 * load. This capture handler routes same-origin, unmodified left clicks through React Router.
 */
export function useHeadingLinkCapture() {
  const navigate = useNavigate();

  return (event: ReactMouseEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;

    const anchor = target.closest('a[href]');
    if (!anchor || !event.currentTarget.contains(anchor)) return;
    if (anchor.getAttribute('target') && anchor.getAttribute('target') !== '_self') return;

    const destination = new URL(anchor.getAttribute('href') ?? '', window.location.href);
    if (destination.origin !== window.location.origin) return;

    event.preventDefault();
    navigate(`${destination.pathname}${destination.search}${destination.hash}`);
  };
}
