import { useRef, useState, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CustomizableDialog, RadioGroup } from 'iwa-react-components';
import { DialogHeading } from '../DialogHeading';
import {
  DIALOG_CONTENT_CLASS_NAME,
  DIALOG_FOOTER_CLASS_NAME,
  resolveVisibility,
} from '../dialogFrame';
import { FocusOnOpen } from '../FocusOnOpen';
import type { ChartImageOptions } from './chartModel';

interface ChoiceOption<T extends string> {
  value: T;
  text: string;
  disabled?: boolean;
}

/** One choice of the image; the library draws no group label, so the fieldset names it. */
function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-sm text-[var(--muted)]">{legend}</legend>
      <RadioGroup
        options={options.map((option) => ({
          key: option.value,
          text: option.text,
          value: option.value,
          disabled: option.disabled,
        }))}
        selectedOption={value}
        onChange={(picked: unknown) => {
          const option = options.find((item) => item.value === picked);
          if (option) onChange(option.value);
        }}
      />
    </fieldset>
  );
}

const PIXEL_RATIOS = ['1', '2', '3'] as const;

export interface ChartImageDialogProps {
  initialOptions: ChartImageOptions;
  /** The plot shows a window of its columns, so the image can hold that window or all of them. */
  scrolling: boolean;
  /** Saves the image; a rejection keeps the dialog open with an error. */
  onSave: (options: ChartImageOptions) => Promise<void>;
  onCancel: () => void;
}

/**
 * Asks how to save a chart as an image: PNG or SVG, on a transparent or white background, the
 * PNG's sharpness, the columns and whether the legend goes with it. Mount it only while it is open.
 */
export function ChartImageDialog({
  initialOptions,
  scrolling,
  onSave,
  onCancel,
}: ChartImageDialogProps) {
  const { t } = useTranslation();
  const actionsRef = useRef<HTMLDivElement>(null);
  const [options, setOptions] = useState(initialOptions);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = <K extends keyof ChartImageOptions>(key: K, value: ChartImageOptions[K]) =>
    setOptions((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await onSave(options);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <CustomizableDialog
      visibility
      onSetVisibility={(next: SetStateAction<boolean>) => {
        if (!resolveVisibility(next, true)) onCancel();
      }}
      className="!w-[520px] !max-w-[calc(100vw-2rem)]"
      contentClassName={DIALOG_CONTENT_CLASS_NAME}
    >
      <FocusOnOpen target={() => actionsRef.current?.querySelector('button')} />
      <DialogHeading text={t('common.chart.image.title')} centered />
      <div className="grid min-w-0 flex-1 gap-x-8 gap-y-5 px-6 pb-6 pt-2 sm:grid-cols-2">
        <Choice
          legend={t('common.chart.image.format')}
          options={[
            { value: 'png', text: 'PNG' },
            { value: 'svg', text: 'SVG' },
          ]}
          value={options.format}
          onChange={(format) => set('format', format)}
        />
        <Choice
          legend={t('common.chart.image.background')}
          options={[
            { value: 'transparent', text: t('common.chart.image.transparent') },
            { value: 'white', text: t('common.chart.image.white') },
          ]}
          value={options.background}
          onChange={(background) => set('background', background)}
        />
        <Choice
          legend={t('common.chart.image.pixelRatio')}
          options={PIXEL_RATIOS.map((ratio) => ({
            value: ratio,
            text: ratio + '×',
            // An SVG is drawn with lines, not pixels.
            disabled: options.format === 'svg',
          }))}
          value={String(options.pixelRatio) as (typeof PIXEL_RATIOS)[number]}
          onChange={(ratio) => set('pixelRatio', Number(ratio) as ChartImageOptions['pixelRatio'])}
        />
        {scrolling ? (
          <Choice
            legend={t('common.chart.image.columns')}
            options={[
              { value: 'view', text: t('common.chart.image.columnsInView') },
              { value: 'all', text: t('common.chart.image.allColumns') },
            ]}
            value={options.columns}
            onChange={(columns) => set('columns', columns)}
          />
        ) : null}
        <label className="inline-flex cursor-pointer items-center gap-2 text-base text-[var(--text)] sm:col-span-2">
          <input
            type="checkbox"
            checked={options.legend}
            onChange={() => set('legend', !options.legend)}
            className="h-5 w-5 cursor-pointer accent-[var(--accent)]"
          />
          {t('common.chart.image.legend')}
        </label>
        {failed ? (
          <p role="alert" className="m-0 text-sm text-[#d0021b] sm:col-span-2">
            {t('common.chart.image.failed')}
          </p>
        ) : null}
      </div>
      <div ref={actionsRef} className={`${DIALOG_FOOTER_CLASS_NAME} flex-col`}>
        <Button
          label={t('common.chart.image.save')}
          style="filled"
          size="medium"
          className="w-full justify-center"
          disabled={saving}
          onClick={() => void save()}
        />
        <Button
          label={t('common.chart.image.cancel')}
          style="outline"
          size="medium"
          className="w-full justify-center"
          onClick={onCancel}
        />
      </div>
    </CustomizableDialog>
  );
}
