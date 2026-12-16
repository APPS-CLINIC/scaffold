import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ContextualSidebar } from '@/components/ContextualSidebar';
import { TopBarCustom } from '@/components/TopBarCustom';
import { usePreloadDictionaries } from '@/features/dictionaries';
import { UrlStateSync } from '@/features/urlState/UrlStateSync';
import { ToastProvider } from '@/ui';

/**
 * App shell: header on top, side menu + routed content in the middle, footer
 * at the bottom. The `h-dvh` grid (`auto 1fr auto`) pins header, menu and
 * footer to the viewport — only `<main>` scrolls (`min-h-0`/`overflow-y-auto`).
 *
 * `UrlStateSync` lives here (inside the router context) so the URL -> Redux
 * mirror is active on every route. `ToastProvider` wraps the routed content, so
 * toasts span the content, not the whole window.
 *
 * Without `navigation` there is no side menu and no tabs in the header, for a screen that opens
 * on its own, such as a facility.
 */
export function RootLayout({ navigation = true }: { navigation?: boolean }) {
  const { t } = useTranslation();
  usePreloadDictionaries();
  return (
    <div className="grid h-dvh w-full min-w-0 max-w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
      <UrlStateSync />
      <header className="min-w-0 overflow-hidden">
        <TopBarCustom navigation={navigation} />
      </header>
      <div className="flex min-h-0 min-w-0 overflow-hidden">
        {navigation ? <ContextualSidebar /> : null}
        {/* Positioned, so visually hidden (absolutely positioned) text scrolls with the content
            instead of stretching the document into a second, page-level scrollbar. */}
        <main className="relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[var(--content-surface)] p-4 sm:p-6">
          <ToastProvider>
            <Outlet />
          </ToastProvider>
        </main>
      </div>
      <footer className="border-t border-border bg-surface px-4 py-2 text-sm text-muted">
        {t('footer.note', { year: new Date().getFullYear() })}
      </footer>
    </div>
  );
}
