import { useId, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
// Imported directly, not through the feature's index, so the chart library loads only here.
import { FacilityUsageChart } from '@/features/facilities/usageChart/FacilityUsageChart';
import { FACILITIES_PREVIEW_PATH } from './facilitiesPreview.path';
import { getFacilityPreviewDetail } from './facilitiesPreview.service';
import { buildFacilityUsage } from './facilityUsage.fixture';

const LINK_CLASS_NAME =
  'font-medium text-[var(--accent)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';

/** A facility's chart on simulated daily data: the year up to yesterday. */
export function FacilityChartPreviewPage() {
  const { t } = useTranslation();
  const { facilityId = '' } = useParams();
  const { search } = useLocation();
  const headingId = useId();
  const facility = getFacilityPreviewDetail(facilityId)?.data;
  const [lastDay] = useState(() => subDays(startOfDay(new Date()), 1));
  const usage = useMemo(
    () => (facility ? buildFacilityUsage(facility, lastDay) : null),
    [facility, lastDay],
  );

  return (
    <div className="min-w-0">
      <Link to={FACILITIES_PREVIEW_PATH + search} className={LINK_CLASS_NAME}>
        {t('facilities.chart.back')}
      </Link>
      <h1 className="mb-5 mt-3 text-2xl text-[var(--navigation-accent)]">
        {facility
          ? t('facilities.demo.facility', { number: facility.number })
          : t('facilities.noResults')}
      </h1>
      {facility && usage ? (
        <section aria-labelledby={headingId}>
          <h2 id={headingId} className="mb-3 mt-0 text-lg">
            {t('facilities.chart.title')}
          </h2>
          <FacilityUsageChart
            number={facility.number}
            currency={facility.contractCurrency}
            usage={usage}
          />
        </section>
      ) : null}
    </div>
  );
}
