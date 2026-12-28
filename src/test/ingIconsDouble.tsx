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

export const Basket = glyph('Basket');
export const Business = glyph('Business');
export const Calendar = glyph('Calendar');
export const Card = glyph('Card');
export const Chart = glyph('Chart');
export const CheckMark = glyph('CheckMark');
export const ChevronDown = glyph('ChevronDown');
export const ChevronRight = glyph('ChevronRight');
export const Cross = glyph('Cross');
export const Download = glyph('Download');
export const Filter = glyph('Filter');
export const Hide = glyph('Hide');
export const History = glyph('History');
export const Home = glyph('Home');
export const Id = glyph('Id');
export const Logout = glyph('Logout');
export const Menu = glyph('Menu');
export const Multicurrency = glyph('Multicurrency');
export const NotificationError = glyph('NotificationError');
export const Office = glyph('Office');
export const PersonsThree = glyph('PersonsThree');
export const Plus = glyph('Plus');
export const Refresh = glyph('Refresh');
export const Search = glyph('Search');
export const Security = glyph('Security');
export const Settings = glyph('Settings');
export const Show = glyph('Show');
