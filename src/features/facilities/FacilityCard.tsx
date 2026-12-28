import { useTranslation } from 'react-i18next';
import { FolderOpen } from 'ing-react-icons';
import type { MessageKey } from '@/i18n/messages/pl';
import { Card, Status, useCustomIcon } from '@/ui';
import type { FacilityDetailsResponse } from './facilities.types';

const FACILITY_GLYPH = <FolderOpen />;

/** Label and value rows of the facility card. */
function FacilityFields({ rows }: { rows: readonly { labelKey: MessageKey; value: string }[] }) {
  const { t } = useTranslation();
  return (
    <dl className="m-0 grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm text-[var(--text)]">
      {rows.map((row) => (
        <div key={row.labelKey} className="contents">
          <dt className="font-bold">
            {t(row.labelKey)}
            <span aria-hidden="true">:</span>
          </dt>
          <dd className="m-0 min-w-0 break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The facility's number, status, level, identification data and description. */
export function FacilityCard({ details }: { details: FacilityDetailsResponse }) {
  const { t } = useTranslation();
  const { data: facility, businessLevel: level, parent } = details;
  const FacilityIcon = useCustomIcon(FACILITY_GLYPH, { size: '2xl', tone: 'brand' });
  const active = facility.status === 'ACTIVE';

  return (
    <Card>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-10">
        <div className="flex shrink-0 justify-start md:justify-center">
          <FacilityIcon />
        </div>
        <div className="min-w-0 space-y-4">
          <div className="flex min-w-0 flex-col items-start gap-1">
            <h2 className="m-0 text-2xl font-bold text-[var(--text)]">
              {t('facilities.demo.facility', { number: facility.number })}
            </h2>
            <Status
              type={active ? 'active' : 'disabled'}
              label={t(active ? 'common.status.active' : 'common.status.archival')}
            />
          </div>
          <FacilityFields rows={[{ labelKey: 'facilities.filter.level', value: String(level) }]} />
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,max-content)_minmax(0,1fr)] lg:gap-x-12">
            <section className="min-w-0">
              <h3 className="mb-2 mt-0 text-xl font-bold text-[var(--text)]">
                {t('facilities.page.identification')}
              </h3>
              <FacilityFields
                rows={[
                  { labelKey: 'facilities.page.type', value: facility.type },
                  { labelKey: 'facilities.page.currency', value: facility.contractCurrency },
                  { labelKey: 'facilities.page.parent', value: parent?.number ?? '–' },
                ]}
              />
            </section>
            <section className="min-w-0">
              <h3 className="mb-2 mt-0 text-xl font-bold text-[var(--text)]">
                {t('facilities.page.description')}
              </h3>
              <p className="m-0 break-words text-sm text-[var(--text)]">{facility.description}</p>
            </section>
          </div>
        </div>
      </div>
    </Card>
  );
}
