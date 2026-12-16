import { endOfMonth } from 'date-fns/endOfMonth';
import { endOfYear } from 'date-fns/endOfYear';
import { min } from 'date-fns/min';
import { parseISO } from 'date-fns/parseISO';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
import type { FacilityQuery, FacilityUsagePeriod } from '@/features/facilities';
import {
  getFacilityPreviewChildren,
  getFacilityPreviewDetails,
  getFacilityPreviewRoots,
} from '@/dev/facilities/facilitiesPreview.service';
import { buildFacilityUsageResponse } from '@/dev/facilities/facilityUsage.fixture';
import { fmLimitsResponseFixture } from '@/dev/fmLimits/fmLimits.fixture';

/** Pages of the facilities tree take this long, so skeletons and cancellation can be seen. */
export const SIMULATED_TREE_DELAY_MS = 500;

/** Answers with `body` as JSON, the way the backend does. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Waits `delayMs`, or rejects as an aborted fetch does when the request is cancelled. */
async function wait(delayMs: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  if (delayMs === 0) return;
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, delayMs);
    signal.addEventListener('abort', abort, { once: true });
  });
}

/** The list's search, its filters (every param but `q` and `cursor`) and the page cursor. */
function readListQuery(search: URLSearchParams): { query: FacilityQuery; cursor?: string } {
  const filters: Record<string, string[]> = {};
  for (const key of new Set(search.keys())) {
    if (key !== 'q' && key !== 'cursor') filters[key] = search.getAll(key);
  }
  return {
    query: { q: search.get('q') ?? '', filters },
    cursor: search.get('cursor') ?? undefined,
  };
}

/** How each period is written in the query string. */
const PERIOD_FORMATS: Record<FacilityUsagePeriod, { pattern: RegExp; text: string }> = {
  day: { pattern: /^\d{4}-\d{2}-\d{2}$/, text: 'YYYY-MM-DD' },
  month: { pattern: /^\d{4}-\d{2}$/, text: 'YYYY-MM' },
  year: { pattern: /^\d{4}$/, text: 'YYYY' },
};

function readPeriod(search: URLSearchParams): FacilityUsagePeriod {
  const period = search.get('period');
  if (period === 'day' || period === 'month' || period === 'year') return period;
  throw new Error('period must be day, month or year');
}

/** The first day of a period in the query string: a day, a month or a year. */
function readStart(search: URLSearchParams, name: string, period: FacilityUsagePeriod): Date {
  const value = search.get(name) ?? '';
  const { pattern, text } = PERIOD_FORMATS[period];
  if (!pattern.test(value)) throw new Error(`${name} must be ${text}`);
  return parseISO(value);
}

/** The last day of the period that starts on `start`. */
function periodEnd(start: Date, period: FacilityUsagePeriod): Date {
  if (period === 'month') return startOfDay(endOfMonth(start));
  if (period === 'year') return startOfDay(endOfYear(start));
  return start;
}

interface SimulatedRoute {
  path: RegExp;
  /** How long the answer takes, so loading states can be seen. */
  delayMs?: number;
  /** Gets the decoded path parameters and the query string. */
  answer: (params: string[], search: URLSearchParams) => Response;
}

const NOT_FOUND = () => json({ message: 'Not found' }, 404);

const ROUTES: readonly SimulatedRoute[] = [
  {
    path: /\/v1\/customers\/[^/]+\/fm-limits$/,
    answer: () => json(fmLimitsResponseFixture),
  },
  {
    // The first page of the roots, or a later one with `cursor`.
    path: /\/v1\/customers\/[^/]+\/facilities$/,
    delayMs: SIMULATED_TREE_DELAY_MS,
    answer: (_, search) => {
      const { query, cursor } = readListQuery(search);
      return json(getFacilityPreviewRoots(query, cursor));
    },
  },
  {
    // A page of the children of one occurrence in the tree, by its key.
    path: /\/v1\/customers\/[^/]+\/facilities\/([^/]+)\/children$/,
    delayMs: SIMULATED_TREE_DELAY_MS,
    answer: ([parentKey = ''], search) => {
      const { query, cursor } = readListQuery(search);
      return json(getFacilityPreviewChildren({ query, parentKey, cursor }));
    },
  },
  {
    path: /\/v1\/facilities\/([^/]+)$/,
    answer: ([id = '']) => {
      const details = getFacilityPreviewDetails(id);
      return details ? json(details) : NOT_FOUND();
    },
  },
  {
    path: /\/v1\/facilities\/([^/]+)\/usage$/,
    answer: ([id = ''], search) => {
      const details = getFacilityPreviewDetails(id);
      if (!details) return NOT_FOUND();
      const period = readPeriod(search);
      const from = readStart(search, 'from', period);
      const to = readStart(search, 'to', period);
      if (from > to) throw new Error('from must not be after to');
      // Days are known up to yesterday, so the current month or year ends there.
      const yesterday = subDays(startOfDay(new Date()), 1);
      return json(
        buildFacilityUsageResponse(
          details.data,
          period,
          from,
          min([periodEnd(to, period), yesterday]),
        ),
      );
    },
  },
];

/**
 * Answers a GET request to an endpoint the backend does not serve yet, from simulated data:
 * the same JSON, statuses and cancellation the backend has. A request it cannot answer gets 400
 * with a message, an unknown path gets 404.
 */
export async function answerSimulatedRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const route =
    request.method === 'GET' ? ROUTES.find((item) => item.path.test(url.pathname)) : undefined;
  const match = route?.path.exec(url.pathname);
  if (!route || !match) return NOT_FOUND();

  await wait(route.delayMs ?? 0, request.signal);
  try {
    return route.answer(match.slice(1).map(decodeURIComponent), url.searchParams);
  } catch (error) {
    return json({ message: error instanceof Error ? error.message : String(error) }, 400);
  }
}
