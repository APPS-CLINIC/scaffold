import { storyText } from '../storyText';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { FacilityUsageChart } from '@/features/facilities/usageChart/FacilityUsageChart';
import { mockFacilityUsage } from '@/features/facilities/usageChart/facilityUsage.mock';

const month = mockFacilityUsage('2024-01-01', '2024-01-31');
const year = mockFacilityUsage('2024-01-01', '2024-12-31');

const meta = {
  title: 'Charts/Facility usage',
  component: FacilityUsageChart,
  args: { days: month, currency: 'PLN', facilityNumber: 'F-1001' },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          "A facility's daily limit and usage on static days: the granted limit as a line, used, available and exceeded as one stack. The checkboxes choose the series; a click on a column, or the arrow keys on the focused chart, open the day's details, closed with x or Escape. Past 60 days the chart scrolls; Download (.png) pictures every day with a title and a legend.",
      },
    },
  },
} satisfies Meta<typeof FacilityUsageChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Last31Days: Story = {
  play: async ({ canvasElement, globals }) => {
    const t = storyText(globals);
    const canvas = within(canvasElement);
    const chart = canvas.getByRole('group', {
      name: t('facilities.usageChart.label', { number: 'F-1001' }),
    });
    chart.focus();
    await userEvent.keyboard('{ArrowRight}');
    const details = await canvas.findByRole('dialog');
    await expect(within(details).getAllByRole('term')).toHaveLength(4);
    await userEvent.click(
      within(details).getByRole('button', { name: t('facilities.usageChart.close') }),
    );
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
  },
};

/** The longest daily range: a window of 60 days with a scrollbar. */
export const Last365Days: Story = { args: { days: year } };

/** A hidden bar leaves its space, so the bars above it stay at their height. */
export const UsedHiddenKeepsHeights: Story = {
  args: { days: year, defaultVisible: ['granted', 'available', 'exceeded'] },
};

/** A hidden bar is taken out, so the bars above it move down. */
export const UsedHiddenDropsBars: Story = {
  args: { days: year, defaultVisible: ['granted', 'available', 'exceeded'], hiddenSeries: 'drop' },
};

/** With no series ticked the chart keeps only its grid and axes. */
export const NothingTicked: Story = { args: { defaultVisible: [] } };

export const NoDays: Story = { args: { days: [] } };
