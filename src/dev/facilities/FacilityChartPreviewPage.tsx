import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { subDays } from 'date-fns/subDays';
import { FacilityUsageChart } from '@/features/facilities/usageChart/FacilityUsageChart';
import { mockFacilityUsage } from '@/features/facilities/usageChart/facilityUsage.mock';
import { formatIsoDate } from '@/i18n/dateFormats';
import { cx } from '@/ui/cx';
import { FACILITIES_PREVIEW_PATH } from './facilitiesPreview.path';
import { getFacilityPreviewDetail } from './facilitiesPreview.service';

/** Days back from yesterday: the default daily range and the longest one. */
const PERIOD_DAYS = { month: 31, year: 365 } as const;
type Period = keyof typeof PERIOD_DAYS;

/** The daily usage chart of one simulated facility, on static days. */
export function FacilityChartPreviewPage() {
  const { t } = useTranslation();
  const { facilityId = '' } = useParams();
  const { search } = useLocation();
  const facility = getFacilityPreviewDetail(facilityId)?.data;
  const [period, setPeriod] = useState<Period>('month');
  const days = useMemo(() => {
    const today = new Date();
    return mockFacilityUsage(
      formatIsoDate(subDays(today, PERIOD_DAYS[period])),
      formatIsoDate(subDays(today, 1)),
    );
  }, [period]);

  return (
    <div className="min-w-0">
      <Link
        to={FACILITIES_PREVIEW_PATH + search}
        className="text-sm text-[var(--navigation-accent)] underline underline-offset-2"
      >
        {t('facilities.demo.backToList')}
      </Link>
      <h1 className="mb-4 mt-2 text-2xl text-[var(--navigation-accent)]">
        {facility
          ? t('facilities.demo.facility', { number: facility.number })
          : t('facilities.noResults')}
      </h1>
      {facility ? (
        <>
          <div
            role="group"
            aria-label={t('facilities.demo.chartPeriod')}
            className="mb-4 flex gap-2"
          >
            {(Object.keys(PERIOD_DAYS) as Period[]).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={period === option}
                onClick={() => setPeriod(option)}
                className={cx(
                  'rounded-full border px-3 py-1 text-sm',
                  period === option
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
                )}
              >
                {t(`facilities.demo.chartPeriod.${option}`)}
              </button>
            ))}
          </div>
          <div className="rounded bg-[var(--surface)] p-6">
            <FacilityUsageChart
              days={days}
              currency={facility.contractCurrency}
              facilityNumber={facility.number}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
