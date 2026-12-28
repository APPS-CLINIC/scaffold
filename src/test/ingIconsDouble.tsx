import type { SVGProps } from 'react';

/**
 * A decorative test glyph for each icon in use; the private corporate icon package is
 * unavailable locally. `data-icon` carries the name of the icon. Like the package, a glyph is
 * 32 px and sets its orange in `style`, so only an `!important` class changes the colour.
 */
function glyph(name: string) {
  return function Glyph(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        data-icon={name}
        {...props}
        style={{ color: '#ff6200' }}
      >
        <path d="M6 6h20v20H6z" fill="currentColor" />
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
