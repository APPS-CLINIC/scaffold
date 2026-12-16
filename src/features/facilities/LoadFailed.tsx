import { useTranslation } from 'react-i18next';

/** A failed facilities request, with a way to send it again. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <p role="alert" className="m-0 text-[var(--text)]">
      {t('facilities.loadFailed')}{' '}
      <button type="button" onClick={onRetry}>
        {t('customers.loading.tryAgain')}
      </button>
    </p>
  );
}
