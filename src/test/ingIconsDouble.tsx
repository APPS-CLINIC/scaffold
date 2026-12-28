import type { SVGProps } from 'react';

/**
 * A decorative test glyph for each icon in use; the private corporate icon package is
 * unavailable locally. `data-icon` carries the name of the icon.
 */
function glyph(name: string) {
  return function Glyph(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" data-icon={name} {...props}>
        <path d="M4 4h16v16H4z" />
      </svg>
    );
  };
}

export const Archive = glyph('Archive');
export const Calendar = glyph('Calendar');
export const Chart = glyph('Chart');
export const Check = glyph('Check');
export const ChevronDown = glyph('ChevronDown');
export const ChevronRight = glyph('ChevronRight');
export const Clipboard = glyph('Clipboard');
export const Clock = glyph('Clock');
export const Cross = glyph('Cross');
export const Document = glyph('Document');
export const Download = glyph('Download');
export const Filter = glyph('Filter');
export const FolderOpen = glyph('FolderOpen');
export const Hide = glyph('Hide');
export const InvoiceZloty = glyph('InvoiceZloty');
export const Logout = glyph('Logout');
export const Menu = glyph('Menu');
export const NotificationError = glyph('NotificationError');
export const OnePerson = glyph('OnePerson');
export const Plus = glyph('Plus');
export const Refresh = glyph('Refresh');
export const Search = glyph('Search');
export const Security = glyph('Security');
export const Settings = glyph('Settings');
export const Show = glyph('Show');
export const Swap = glyph('Swap');
export const Zgrupuj = glyph('Zgrupuj');
