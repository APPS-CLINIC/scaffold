import { parseISO } from 'date-fns/parseISO';
import type { FacilityQuery } from '@/features/facilities';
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

/** A calendar day of the query string, `YYYY-MM-DD`. */
function readDay(search: URLSearchParams, name: string): Date {
  const value = search.get(name) ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${name} must be a YYYY-MM-DD day`);
  return parseISO(value);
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
      const from = readDay(search, 'from');
      const to = readDay(search, 'to');
      if (from > to) throw new Error('from must not be after to');
      return json(buildFacilityUsageResponse(details.data, from, to));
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
