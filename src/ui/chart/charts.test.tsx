import { createRef } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as EChartsCore from 'echarts/core';
import i18n from '@/i18n';
import type { ChartHandle, ChartProps, ChartSeries } from './chartModel';

// Three columns 100 pixels wide from x = 0, and 10 pixels for every unit of value up from y = 200.
const echarts = vi.hoisted(() => {
  const zr: Record<string, (event: { offsetX: number; offsetY: number }) => void> = {};
  const events: Record<string, () => void> = {};
  return {
    zr,
    events,
    zoom: [] as { startValue: number }[],
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
    getDataURL: vi.fn(() => 'data:image/png;base64,AAAA'),
    renderToSVGString: vi.fn(() => '<svg>chart</svg>'),
    getZr: () => ({ on: (name: string, handler: (typeof zr)[string]) => (zr[name] = handler) }),
    on: (name: string, handler: () => void) => (events[name] = handler),
    getOption(): { dataZoom: { startValue: number }[] } {
      return { dataZoom: this.zoom };
    },
    containPixel: (_: string, [x, y]: number[]) => x! >= 0 && x! < 300 && y! >= 0 && y! <= 200,
    convertFromPixel: (_: object, [x]: number[]) => [(x! - 50) / 100, 0],
    convertToPixel: (_: object, [index, value]: number[]) => [50 + index! * 100, 200 - value! * 10],
  };
});

// The fake chart is given with the mock itself, so it stays when mocks are reset between tests.
const { init } = vi.hoisted(() => ({ init: vi.fn(() => echarts) }));
vi.mock('echarts/core', async (importOriginal) => ({
  ...(await importOriginal<typeof EChartsCore>()),
  init,
}));

const { EChartsChart } = await import('./EChartsChart');
const { Chart } = await import('./Chart');

const series: ChartSeries[] = [
  { id: 'used', name: 'Used', values: [1, 2, 3], color: '#111111' },
  { id: 'available', name: 'Available', values: [4, 5, 6], color: '#222222' },
];
const categories = ['1 Dec', '2 Dec', '3 Dec'];
const formatValue = (value: number) => String(value);

function props(overrides: Partial<ChartProps> = {}): ChartProps {
  return {
    kind: 'stackedBar',
    categories,
    series,
    label: 'Chart 1',
    height: 240,
    formatValue,
    ...overrides,
  };
}

function clickAt(x: number, y: number) {
  act(() => echarts.zr.click!({ offsetX: x, offsetY: y }));
}

/** As when the scroll bar is dragged: ECharts moves its window and tells about it. */
function scrollTo(first: number) {
  echarts.zoom = [{ startValue: first }];
  act(() => echarts.events.datazoom!());
}

function lastZoom() {
  const option = echarts.setOption.mock.lastCall?.[0] as { dataZoom: object[] };
  return option.dataZoom[0];
}

function lastSeriesColors() {
  const option = echarts.setOption.mock.lastCall?.[0] as { series: { color: string }[] };
  return option.series.map((item) => item.color);
}

describe('EChartsChart', () => {
  it('draws the series, redraws on new data and disposes the chart when it leaves', () => {
    const { rerender, unmount } = render(<EChartsChart {...props()} />);
    expect(screen.getByRole('img', { name: 'Chart 1' })).toHaveStyle({ height: '240px' });
    expect(echarts.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({
        series: [
          expect.objectContaining({ id: 'used', type: 'bar', data: [1, 2, 3] }),
          // The bar above in a stack reaches down to the axis, behind the one under it.
          expect.objectContaining({ id: 'available', type: 'bar', data: [5, 7, 9] }),
        ],
      }),
      { notMerge: true },
    );

    const calls = echarts.setOption.mock.calls.length;
    rerender(<EChartsChart {...props()} label="Chart 1" />);
    expect(echarts.setOption).toHaveBeenCalledTimes(calls);
    rerender(<EChartsChart {...props({ kind: 'line' })} />);
    expect(echarts.setOption).toHaveBeenCalledTimes(calls + 1);

    unmount();
    expect(echarts.dispose).toHaveBeenCalled();
  });

  it('calls the latest filter handler from the toolbox', () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = render(
      <EChartsChart {...props({ filter: { label: 'Filters', onOpen: first } })} />,
    );
    rerender(<EChartsChart {...props({ filter: { label: 'Filters', onOpen: latest } })} />);
    const option = echarts.setOption.mock.lastCall?.[0] as {
      toolbox: { feature: { myFilter: { onclick: () => void } } };
    };
    option.toolbox.feature.myFilter.onclick();
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });
});

describe('ChartFrame', () => {
  const details = { unit: 'PLN', columnTitles: ['01.12.2026', '02.12.2026', '03.12.2026'] };

  it('chooses the series with its checkboxes and drops the bars above a hidden one', async () => {
    const user = userEvent.setup();
    render(<EChartsChart {...props()} />);
    const boxes = within(
      screen.getByRole('group', { name: i18n.t('common.chart.showOnChart') }),
    ).getAllByRole('checkbox');
    expect(boxes.map((box) => box.closest('label')?.textContent)).toEqual(['Used', 'Available']);
    expect(boxes.every((box) => (box as HTMLInputElement).checked)).toBe(true);

    await user.click(screen.getByRole('checkbox', { name: 'Used' }));
    expect(screen.getByRole('checkbox', { name: 'Used' })).not.toBeChecked();
    expect(lastSeriesColors()).toEqual(['#222222']);
    await user.click(screen.getByRole('checkbox', { name: 'Used' }));
    expect(lastSeriesColors()).toEqual(['#111111', '#222222']);
  });

  it('shows the values of a clicked column above it until its close button or Escape', async () => {
    const user = userEvent.setup();
    render(<EChartsChart {...props({ ...details, formatAmount: (value) => value.toFixed(2) })} />);
    expect(screen.getByText('PLN')).toBeInTheDocument();

    clickAt(160, 190);
    const card = screen.getByRole('dialog', { name: '02.12.2026' });
    const rows = within(card)
      .getAllByRole('definition')
      .map((value) => value.closest('div')?.textContent);
    expect(rows).toEqual(['Used2.00 PLN', 'Available5.00 PLN']);
    expect(within(card).getByText('2.00')).toHaveClass('font-bold');
    // The outline goes round the one stack, 60% of the column wide, from its top down to zero:
    // 2 px away from the bars, with a 2 px line, its corners 4 px further out than theirs.
    const outline = card.parentElement!.parentElement!.querySelector('.border-2');
    expect(outline).toHaveStyle({
      left: '116px',
      width: '68px',
      top: '126px',
      height: '78px',
      borderRadius: '4px',
    });

    // One card at a time: another column takes its place.
    clickAt(260, 10);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: '03.12.2026' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: i18n.t('common.chart.closeDetails') }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    clickAt(60, 190);
    screen.getByRole('button', { name: i18n.t('common.chart.closeDetails') }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists only the ticked series and closes when the drawing changes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<EChartsChart {...props(details)} />);
    await user.click(screen.getByRole('checkbox', { name: 'Available' }));
    clickAt(60, 190);
    const card = screen.getByRole('dialog', { name: '01.12.2026' });
    expect(
      within(card)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual(['Used']);

    rerender(<EChartsChart {...props({ ...details, kind: 'bar' })} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Nothing ticked: the plot keeps its axes and a click shows nothing.
    await user.click(screen.getByRole('checkbox', { name: 'Used' }));
    clickAt(60, 190);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows sixty columns at a time, or all of them, and keeps the window until new columns come', async () => {
    const user = userEvent.setup();
    const days = Array.from({ length: 90 }, (_, index) => `Day ${index}`);
    const long = series.map((item) => ({
      ...item,
      values: days.map((_, index) => (index % 5) + 1),
    }));
    const { rerender } = render(
      <EChartsChart {...props({ categories: days, series: long, columnTitles: days })} />,
    );
    // The scroll bar sits under the plot, which keeps its height.
    expect(screen.getByRole('img', { name: 'Chart 1' })).toHaveStyle({ height: '256px' });
    expect(lastZoom()).toMatchObject({ startValue: 0, endValue: 59 });

    clickAt(60, 190);
    expect(screen.getByRole('dialog', { name: 'Day 0' })).toBeInTheDocument();
    // Scrolling moves the columns, so the details close.
    scrollTo(20);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // A redraw for another series keeps the columns in view.
    await user.click(screen.getByRole('checkbox', { name: 'Used' }));
    expect(lastZoom()).toMatchObject({ startValue: 20, endValue: 79 });

    // The toolbox switches to all the columns and back to the same window.
    const toggle = () => {
      const option = echarts.setOption.mock.lastCall?.[0] as {
        toolbox: { feature: { myView: { title: string; onclick: () => void } } };
      };
      expect(option.toolbox.feature.myView.title).toBe(
        i18n.t(lastZoom() ? 'common.chart.showAll' : 'common.chart.scroll'),
      );
      act(() => option.toolbox.feature.myView.onclick());
    };
    clickAt(60, 190);
    toggle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(lastZoom()).toBeUndefined();
    expect(screen.getByRole('img', { name: 'Chart 1' })).toHaveStyle({ height: '240px' });
    toggle();
    expect(lastZoom()).toMatchObject({ startValue: 20, endValue: 79 });

    // New columns start from the first one, a window at a time.
    toggle();
    const fewer = days.slice(0, 80);
    rerender(<EChartsChart {...props({ categories: fewer, series: long, columnTitles: fewer })} />);
    expect(lastZoom()).toMatchObject({ startValue: 0, endValue: 59 });
  });

  it('shows nothing on a click without column titles or outside the plot', () => {
    const { rerender } = render(<EChartsChart {...props()} />);
    clickAt(60, 190);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    rerender(<EChartsChart {...props(details)} />);
    clickAt(60, 250);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists a zero amount in the details of a column too', () => {
    const withZero = [{ ...series[0]!, values: [1, 0, 3] }, series[1]!];
    render(<EChartsChart {...props({ ...details, series: withZero })} />);

    clickAt(160, 190);
    const card = screen.getByRole('dialog', { name: '02.12.2026' });
    expect(
      within(card)
        .getAllByRole('definition')
        .map((value) => value.closest('div')?.textContent),
    ).toEqual(['Used0\u00a0PLN', 'Available5\u00a0PLN']);
  });

  it('rounds the outline of a clicked column as its bars are rounded', () => {
    const { rerender } = render(<EChartsChart {...props({ ...details, barRadius: 4 })} />);
    clickAt(160, 190);
    const outline = () => document.querySelector('.border-2');
    expect(outline()).toHaveStyle({ left: '116px', width: '68px', borderRadius: '8px' });

    // A slim bar is rounded no more than half its width: a round cap in a round outline.
    rerender(<EChartsChart {...props({ ...details, barRadius: 999, barMaxWidth: 14 })} />);
    clickAt(160, 190);
    expect(outline()).toHaveStyle({ left: '139px', width: '22px', borderRadius: '11px' });
  });
});

describe('Chart image', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  /** The anchors the chart clicks to save a file. */
  function savedFiles() {
    const files: { name: string; url: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      files.push({ name: this.download, url: this.href });
    });
    return files;
  }

  function lastImageOption() {
    return echarts.setOption.mock.lastCall?.[0] as {
      backgroundColor: string;
      legend?: object;
      toolbox: { show?: boolean };
      dataZoom: object[];
      xAxis: { data: string[] };
      yAxis: { name?: string };
      series: { id: string }[];
    };
  }

  const dialog = () => screen.getByRole('dialog', { name: 'Download the chart' });

  it('offers no image without a file name', () => {
    render(<EChartsChart {...props()} />);
    expect(screen.queryByRole('button', { name: 'Download (.png)' })).not.toBeInTheDocument();
  });

  it('leaves the link to the page, which opens the dialog through the handle', () => {
    const handle = createRef<ChartHandle>();
    // Without a file name there is nothing to save, so the handle opens nothing.
    const { rerender } = render(<EChartsChart {...props({ imageLink: false, ref: handle })} />);
    act(() => handle.current?.openImageDialog());
    expect(screen.queryByRole('dialog', { name: 'Download the chart' })).toBeNull();

    rerender(
      <EChartsChart
        {...props({ exportFileName: 'facility-F-1', imageLink: false, ref: handle })}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Download (.png)' })).not.toBeInTheDocument();
    act(() => handle.current?.openImageDialog());
    expect(dialog()).toBeInTheDocument();
  });

  it('saves the ticked series as the dialog asks and keeps the choice for the next image', async () => {
    const user = userEvent.setup();
    const files = savedFiles();
    render(<EChartsChart {...props({ unit: 'PLN', exportFileName: 'facility-F-1' })} />);
    await user.click(screen.getByRole('checkbox', { name: 'Used' }));

    await user.click(screen.getByRole('button', { name: 'Download (.png)' }));
    // Three columns fit, so there is no range to pick.
    expect(within(dialog()).queryByRole('group', { name: 'Range' })).not.toBeInTheDocument();
    expect(within(dialog()).getByRole('radio', { name: 'PNG' })).toBeChecked();
    expect(within(dialog()).getByRole('radio', { name: 'White' })).toBeChecked();
    expect(within(dialog()).getByRole('radio', { name: '2×' })).toBeChecked();
    expect(within(dialog()).getByRole('checkbox', { name: 'Legend and unit' })).toBeChecked();

    await user.click(within(dialog()).getByRole('button', { name: 'Download' }));
    expect(init).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), undefined, {
      renderer: 'canvas',
      width: 320,
      height: 240 + 40,
    });
    expect(lastImageOption()).toMatchObject({
      backgroundColor: '#ffffff',
      legend: { selectedMode: false },
      toolbox: { show: false },
      dataZoom: [],
      yAxis: { name: 'PLN' },
    });
    expect(lastImageOption().series.map((item) => item.id)).toEqual(['available']);
    expect(echarts.getDataURL).toHaveBeenLastCalledWith({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: '#ffffff',
    });
    expect(files).toEqual([{ name: 'facility-F-1.png', url: 'data:image/png;base64,AAAA' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Download (.png)' }));
    await user.click(within(dialog()).getByRole('radio', { name: 'SVG' }));
    // An SVG has no pixels to choose.
    expect(within(dialog()).getByRole('radio', { name: '3×' })).toBeDisabled();
    await user.click(within(dialog()).getByRole('radio', { name: 'Transparent' }));
    await user.click(within(dialog()).getByRole('checkbox', { name: 'Legend and unit' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Download' }));
    expect(init).toHaveBeenLastCalledWith(null, undefined, {
      renderer: 'svg',
      ssr: true,
      width: 320,
      height: 240,
    });
    expect(lastImageOption().backgroundColor).toBe('transparent');
    expect(lastImageOption().legend).toBeUndefined();
    expect(lastImageOption().yAxis.name).toBeUndefined();
    expect(files[1]).toEqual({
      name: 'facility-F-1.svg',
      url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg>chart</svg>'),
    });

    await user.click(screen.getByRole('button', { name: 'Download (.png)' }));
    expect(within(dialog()).getByRole('radio', { name: 'SVG' })).toBeChecked();
    expect(within(dialog()).getByRole('radio', { name: 'Transparent' })).toBeChecked();
    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('holds the columns in view or all of them, and stays open when the image fails', async () => {
    const user = userEvent.setup();
    const files = savedFiles();
    const days = Array.from({ length: 90 }, (_, index) => `Day ${index}`);
    const long = series.map((item) => ({ ...item, values: days.map(() => 1) }));
    render(
      <EChartsChart {...props({ categories: days, series: long, exportFileName: 'chart' })} />,
    );
    scrollTo(20);

    await user.click(screen.getByRole('button', { name: 'Download (.png)' }));
    expect(within(dialog()).getByRole('radio', { name: 'Visible part' })).toBeChecked();
    await user.click(within(dialog()).getByRole('button', { name: 'Download' }));
    expect(lastImageOption().xAxis.data).toEqual(days.slice(20, 80));

    await user.click(screen.getByRole('button', { name: 'Download (.png)' }));
    await user.click(within(dialog()).getByRole('radio', { name: 'Whole chart' }));
    echarts.getDataURL.mockImplementationOnce(() => {
      throw new Error('No canvas');
    });
    await user.click(within(dialog()).getByRole('button', { name: 'Download' }));
    expect(lastImageOption().xAxis.data).toEqual(days);
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(
      'The image could not be prepared. Try again.',
    );
    expect(files).toHaveLength(1);
  });
});

describe('Chart', () => {
  it('draws the chart once the chart library has loaded', async () => {
    render(<Chart {...props()} />);
    expect(await screen.findByRole('img', { name: 'Chart 1' })).toHaveStyle({ height: '240px' });
    expect(echarts.setOption).toHaveBeenCalled();
  });
});
