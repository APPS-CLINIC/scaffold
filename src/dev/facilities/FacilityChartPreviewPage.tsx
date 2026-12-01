import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { subDays } from 'date-fns/subDays';
import { FacilityUsageChart } from '@/features/facilities/usageChart/FacilityUsageChart';
import { mockFacilityUsage } from '@/features/facilities/usageChart/facilityUsage.mock';
import { formatIsoDate } from '@/i18n/dateFormats';
import { Chips } from '@/ui';
import { FACILITIES_PREVIEW_PATH } from './facilitiesPreview.path';
import { getFacilityPreviewDetail } from './facilitiesPreview.service';

/** Days back from yesterday: the default daily range and the longest one. */
const PERIOD_DAYS = { month: 31, year: 365 } as const;
type Period = keyof typeof PERIOD_DAYS;
const PERIODS = Object.keys(PERIOD_DAYS) as Period[];

const isPeriod = (value: unknown): value is Period => PERIODS.includes(value as Period);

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
          <div role="group" aria-label={t('facilities.demo.chartPeriod')} className="mb-4">
            <Chips
              value={period}
              onChange={(next: unknown) => {
                if (isPeriod(next)) setPeriod(next);
              }}
            >
              {PERIODS.map((option) => (
                <Chips.Chip
                  key={option}
                  label={t(`facilities.demo.chartPeriod.${option}`)}
                  value={option}
                />
              ))}
            </Chips>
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
