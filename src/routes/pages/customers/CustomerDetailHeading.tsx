import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { getNavigationItemPath, resolveNavigation } from '@/routes/navigation';
import { ScreenHeading, type ScreenHeadingItem } from '@/ui';
import { useHeadingLinkCapture } from './useHeadingLinkCapture';

/** IWA page heading with the manifest-configured return destination. */
export function CustomerDetailHeading() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const onClickCapture = useHeadingLinkCapture();
  const section = resolveNavigation(pathname).section;
  const rootItemId = section?.context?.breadcrumb?.rootItem;
  const rootItem = section?.sidebar.items.find((item) => item.id === rootItemId);
  const items: readonly ScreenHeadingItem[] =
    section && rootItem
      ? [
          {
            label: t('customers.details.backToList'),
            navigateTo: getNavigationItemPath(section, rootItem),
          },
        ]
      : [];

  return (
    <div onClickCapture={onClickCapture}>
      <ScreenHeading pageName={t('customers.details.pageTitle')} items={items} />
    </div>
  );
}
