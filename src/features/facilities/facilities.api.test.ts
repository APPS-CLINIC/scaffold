import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '@/app/store';
import * as simulatedApi from '@/dev/api/simulatedApi';
import { SIMULATED_TREE_DELAY_MS } from '@/dev/api/simulatedApi';
import { facilitiesApi } from './facilities.api';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

async function settle<T>(request: { unwrap: () => Promise<T> }) {
  await vi.advanceTimersByTimeAsync(SIMULATED_TREE_DELAY_MS);
  return request.unwrap();
}

const query = { q: '', filters: {} };
const list = { customerId: '23997', query };

describe('Facilities RTK Query cache', () => {
  it('loads one branch into the cache without changing the first answer', async () => {
    const store = makeStore();
    const root = store.dispatch(facilitiesApi.endpoints.getFacilities.initiate(list));
    const pending = facilitiesApi.endpoints.getFacilities.select(list)(store.getState());
    expect(pending.isLoading).toBe(true);
    expect(pending.data).toBeUndefined();
    const initial = await settle(root);
    expect(initial.snapshot.nodes[0]).toMatchObject({
      hasChildren: true,
      childrenState: 'unloaded',
      children: [],
    });
    const transport = JSON.stringify(initial.response);
    const child = store.dispatch(
      facilitiesApi.endpoints.getFacilityChildren.initiate({
        ...list,
        parentKey: 'lending-1',
      }),
    );
    const readRoot = () =>
      facilitiesApi.endpoints.getFacilities.select(list)(store.getState()).data;
    expect(readRoot()?.snapshot.nodes[0]).toMatchObject({
      childrenState: 'loading',
      children: [],
      hasChildren: true,
    });
    await vi.advanceTimersByTimeAsync(SIMULATED_TREE_DELAY_MS - 1);
    expect(readRoot()?.snapshot.nodes[0]?.children).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    await child.unwrap();
    const loaded = facilitiesApi.endpoints.getFacilities.select(list)(store.getState()).data;
    expect(loaded?.snapshot.nodes[0]).toMatchObject({ childrenState: 'loaded' });
    expect(loaded?.snapshot.nodes[0]?.children[0]?.key).toBe('lending-2');
    expect(JSON.stringify(loaded?.response)).toBe(transport);
    child.unsubscribe();
    root.unsubscribe();
    store.dispatch(facilitiesApi.util.resetApiState());
  });
  it('exposes a branch failure and allows a valid retry', async () => {
    const store = makeStore();
    const root = store.dispatch(facilitiesApi.endpoints.getFacilities.initiate(list));
    await settle(root);
    const failed = store.dispatch(
      facilitiesApi.endpoints.getFacilityChildren.initiate({
        ...list,
        parentKey: 'lending-1',
        cursor: '-1',
      }),
    );
    await expect(settle(failed)).rejects.toMatchObject({ status: 400 });
    expect(
      facilitiesApi.endpoints.getFacilities.select(list)(store.getState()).data?.snapshot.nodes[0]
        ?.childrenState,
    ).toBe('error');
    const retry = store.dispatch(
      facilitiesApi.endpoints.getFacilityChildren.initiate({
        ...list,
        parentKey: 'lending-1',
      }),
    );
    await settle(retry);
    expect(
      facilitiesApi.endpoints.getFacilities.select(list)(store.getState()).data?.snapshot.nodes[0]
        ?.childrenState,
    ).toBe('loaded');
    failed.unsubscribe();
    retry.unsubscribe();
    root.unsubscribe();
    store.dispatch(facilitiesApi.util.resetApiState());
  });

  it('restores an unloaded branch after cancellation and allows a new request', async () => {
    const store = makeStore();
    const root = store.dispatch(facilitiesApi.endpoints.getFacilities.initiate(list));
    await settle(root);
    const arg = { ...list, parentKey: 'lending-1' };
    const child = store.dispatch(facilitiesApi.endpoints.getFacilityChildren.initiate(arg));
    const response = child.unwrap();
    child.abort();
    await expect(response).rejects.toMatchObject({ name: 'AbortError' });
    await vi.advanceTimersByTimeAsync(SIMULATED_TREE_DELAY_MS);
    const readRoot = () =>
      facilitiesApi.endpoints.getFacilities.select(list)(store.getState()).data;
    expect(readRoot()?.snapshot.nodes[0]).toMatchObject({
      childrenState: 'unloaded',
      children: [],
    });
    const retry = store.dispatch(facilitiesApi.endpoints.getFacilityChildren.initiate(arg));
    await settle(retry);
    expect(readRoot()?.snapshot.nodes[0]?.children[0]?.key).toBe('lending-2');
    child.unsubscribe();
    retry.unsubscribe();
    root.unsubscribe();
    store.dispatch(facilitiesApi.util.resetApiState());
  });

  it('asks for one occurrence by its key, each filter value as its own param', async () => {
    const answer = vi
      .spyOn(simulatedApi, 'answerSimulatedRequest')
      .mockResolvedValue(
        Response.json({ parentKey: 'a/b', nodes: [], total: 0, nextCursor: null }),
      );
    const store = makeStore();
    const request = store.dispatch(
      facilitiesApi.endpoints.getFacilityChildren.initiate({
        customerId: '23 997',
        query: {
          q: 'F-1',
          filters: { group: ['LENDING', 'TFS'], 'expiryDate.from': ['2026-01-01'] },
        },
        parentKey: 'a/b',
        cursor: '2',
      }),
    );
    await expect(request.unwrap()).resolves.toMatchObject({ nodes: [] });

    const url = new URL(answer.mock.calls[0]![0].url);
    expect(url.pathname).toBe('/api/v1/customers/23%20997/facilities/a%2Fb/children');
    expect([...url.searchParams]).toEqual([
      ['q', 'F-1'],
      ['group', 'LENDING'],
      ['group', 'TFS'],
      ['expiryDate.from', '2026-01-01'],
      ['cursor', '2'],
    ]);
    request.unsubscribe();
  });
});
