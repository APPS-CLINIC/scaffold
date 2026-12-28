import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { TabMenu, TopBar, type NavigationIconComponent } from '@/ui';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Logout, OnePerson, Search, Settings } from 'ing-react-icons';
import { useAppSelector } from '@/app/hooks';
import { chooseLanguage } from '@/i18n';
import { LANGUAGES, type LanguageOption } from '@/i18n/languages';
import { selectPathname } from '@/features/urlState/urlState.selectors';
import { resolveNavigation } from '@/routes/navigation';
import { Logo } from '@/components/Logo';

/** A clock with an arrow that turns back; `ing-react-icons` has only the plain `Clock`. */
function HistoryIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="2 2 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
    >
      <path d="M5.4 12.4a6.65 6.65 0 1 0 .63-3" />
      <path d="M5.23 5.7v3.7h3.85" strokeLinejoin="round" />
      <path d="M12 7.85v4.45l2.3 2.15" />
      <circle cx="12" cy="12.3" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** An orange icon in a thin grey ring. */
function RingIcon({ icon: Icon }: { icon: NavigationIconComponent }) {
  return (
    <span
      aria-hidden="true"
      // `!` because the library gives every span in an item of the bar its own border colour.
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border !border-[#bdbdbd] text-[var(--navigation-accent)]"
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

/**
 * Top bar with the primary tab navigation (IWA TopBar + TabMenu).
 *
 * The active tab is not local state: clicking a tab only navigates, and the
 * URL remains the source of truth. A pure route resolver applies the declared
 * navigation policy and gives this component one render model for global and
 * contextual modes. Deep links, back/forward and programmatic navigation
 * therefore reconstruct the same state without policy branches in JSX.
 *
 * Without `navigation` the bar keeps the logo and the items on the right, with no tabs.
 *
 * An open menu of the bar (the language, "Mój profil") closes on a click off the bar and on
 * Escape. The library gives no way to close one, and each menu item keeps whether it is open:
 * the menu items get a new key, so they mount closed.
 */
export const TopBarCustom = ({ navigation = true }: { navigation?: boolean }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const pathname = useAppSelector(selectPathname);
  const topNavigation = resolveNavigation(pathname).topBar;
  const language: LanguageOption =
    LANGUAGES.find(({ code }: LanguageOption) => code === i18n.resolvedLanguage) ?? LANGUAGES[0];

  const bar = useRef<HTMLDivElement>(null);
  // Whether a menu may be open: set by any click on the bar, so a click elsewhere does not
  // mount the menus anew for nothing.
  const menuMayBeOpen = useRef(false);
  const [menuRound, setMenuRound] = useState(0);
  const closeMenus = useCallback(() => {
    if (!menuMayBeOpen.current) return;
    menuMayBeOpen.current = false;
    setMenuRound((round) => round + 1);
  }, []);
  useEffect(() => {
    // Listened to on the document after React has handled the click, so a picked option has
    // already done its work; a menu drawn outside the bar counts as off the bar.
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Node && bar.current?.contains(event.target)) {
        menuMayBeOpen.current = true;
      } else {
        closeMenus();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenus();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [closeMenus]);

  return (
    // `contents` adds no box: the element only marks what belongs to the bar.
    <div ref={bar} className="contents">
      <TopBar
        // Room between the row of items and the tabs for the ring around a clicked item,
        // which reaches past the bottom of that row.
        className="gap-1 px-6 py-2"
        logo={<Logo />}
        onLogoClick={() => {
          closeMenus();
          navigate('/');
        }}
        items={[
          <TopBar.Item
            key="recently-viewed"
            menu={false}
            icon={<RingIcon icon={HistoryIcon} />}
            label={t('topbar.recentlyViewed')}
            onClick={closeMenus}
          />,
          <TopBar.Item
            key="quick-search"
            menu={false}
            icon={<RingIcon icon={Search} />}
            label={t('topbar.quickSearch')}
            onClick={closeMenus}
          />,
          // The design names the language in itself, with no icon.
          <TopBar.Item
            key={`language-${menuRound}`}
            menu
            menuProps={{
              icon: null,
              label: language.name,
              items: LANGUAGES.map(({ code, name }: LanguageOption) => ({
                label: name,
                // The library needs an icon on every item and replaces its class, so a hidden
                // tick would still show: the other languages get an empty box of the tick's width.
                icon:
                  code === language.code ? (
                    <Check aria-hidden="true" className="h-5 w-5" />
                  ) : (
                    <span aria-hidden="true" className="inline-block w-5" />
                  ),
                command: () => {
                  void chooseLanguage(code);
                },
              })),
            }}
          />,
          <TopBar.Item
            key={`my-profile-${menuRound}`}
            menu
            menuProps={{
              icon: <RingIcon icon={OnePerson} />,
              label: t('topbar.myProfile'),
              items: [
                { icon: <Settings />, label: t('topbar.settings') },
                { icon: <Logout />, label: t('topbar.logout') },
              ],
            }}
          />,
        ]}
      >
        {navigation ? (
          <TabMenu
            activeIndex={topNavigation.activeIndex}
            items={topNavigation.items.map((tab) => ({ label: t(tab.labelKey) }))}
            // The prop is typed as Dispatch<SetStateAction<number>>, so it must
            // also accept an updater function; resolve it against the current index.
            onChangeActiveIndex={(value: SetStateAction<number>) => {
              closeMenus();
              const index = typeof value === 'function' ? value(topNavigation.activeIndex) : value;
              const item = topNavigation.items[index];
              if (item) navigate(item.path);
            }}
          />
        ) : null}
      </TopBar>
    </div>
  );
};
