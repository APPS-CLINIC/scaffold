import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectListQuery } from '@/features/urlState/urlState.selectors';
import { useLoadingPhase } from '@/ui';
import {
  facilitiesApi,
  useGetFacilitiesQuery,
  useLazyGetFacilityChildrenQuery,
} from './facilities.api';
import type { FacilityChildrenRequest } from './facilities.api';
import { facilityQueryKey } from './facilities.filters';
import { allFacilityNodes, facilityChildrenComplete } from './facilities.types';
import type { FacilityLevel, FacilityQuery } from './facilities.types';

/**
 * The data of the customer's facilities: the roots for the URL query, further root and child
 * pages, the matches a search reveals and the pages a facility level needs.
 */
export function useCustomerFacilities(customerId: string) {
  const dispatch = useAppDispatch();
  const listQuery = useAppSelector(selectListQuery);
  const requestKey = facilityQueryKey(listQuery.q, listQuery.filters);
  // A currency-only URL change keeps the same service request and cached branches.
  const list = useMemo(
    () => ({ customerId, query: JSON.parse(requestKey) as FacilityQuery }),
    [customerId, requestKey],
  );
  const {
    currentData: data,
    data: previousData,
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useGetFacilitiesQuery(list);
  const loadingPhase = useLoadingPhase(isFetching, customerId + requestKey);
  const [toolbarReady, setToolbarReady] = useState(false);
  if (!toolbarReady && (data !== undefined || isError)) setToolbarReady(true);
  const [fetchChildren] = useLazyGetFacilityChildrenQuery();

  const loadPage = useCallback(
    async (request: FacilityChildrenRequest, signal?: AbortSignal) => {
      signal?.throwIfAborted();
      const pending = fetchChildren(request);
      const abort = () => pending.abort();
      signal?.addEventListener('abort', abort, { once: true });
      try {
        return await pending.unwrap();
      } finally {
        signal?.removeEventListener('abort', abort);
      }
    },
    [fetchChildren],
  );
  // The cache is read at call time: loops below must see pages merged by earlier awaits.
  const readData = useCallback(
    () =>
      dispatch(
        (_dispatch, getState) =>
          facilitiesApi.endpoints.getFacilities.select(list)(getState()).data,
      ),
    [dispatch, list],
  );
  const findNode = useCallback(
    (key: string) =>
      allFacilityNodes(readData()?.snapshot.nodes ?? []).find((node) => node.key === key),
    [readData],
  );

  const loadChildren = useCallback(
    async (key: string, signal?: AbortSignal) => {
      const node = findNode(key);
      if (!node?.hasChildren || facilityChildrenComplete(node)) return;
      return loadPage({ ...list, parentKey: key, cursor: node.nextCursor ?? undefined }, signal);
    },
    [findNode, list, loadPage],
  );
  const loadMoreRoots = useCallback(
    async (signal?: AbortSignal) => {
      const cursor = readData()?.nextRootCursor;
      if (cursor) return loadPage({ ...list, parentKey: null, cursor }, signal);
    },
    [readData, loadPage, list],
  );
  // Follows the branch's remaining child pages and returns the branch as cached afterwards.
  const loadAllChildren = useCallback(
    async (key: string, signal?: AbortSignal) => {
      let node = findNode(key);
      while (node?.hasChildren && !facilityChildrenComplete(node)) {
        signal?.throwIfAborted();
        await loadChildren(key, signal);
        node = findNode(key);
      }
      return node;
    },
    [findNode, loadChildren],
  );

  // A filtered branch holds only matches and their ancestors, so every child page of a
  // revealed branch is needed: a match can sit on a later sibling page.
  const response = data?.response;
  useEffect(() => {
    const controller = new AbortController();
    const revealMatches = async () => {
      // The answer lists deeper branches first; parents must be loaded before children.
      for (const key of [...(response?.view.autoExpandedKeys ?? [])].reverse())
        await loadAllChildren(key, controller.signal);
    };
    void revealMatches().catch(() => undefined);
    return () => controller.abort();
  }, [response, loadAllChildren]);

  // Opens every branch above `level`, fetching the root and child pages it needs on the way.
  const expandToLevel = useCallback(
    async (level: FacilityLevel, signal: AbortSignal) => {
      while (readData()?.nextRootCursor) {
        signal.throwIfAborted();
        await loadMoreRoots(signal);
      }
      const queue = [...(readData()?.snapshot.nodes ?? [])];
      const keys: string[] = [];
      for (let index = 0; index < queue.length; index++) {
        signal.throwIfAborted();
        const pending = queue[index];
        if (!pending?.hasChildren || pending.businessLevel >= level) continue;
        keys.push(pending.key);
        const current = await loadAllChildren(pending.key, signal);
        queue.push(...(current?.children ?? []));
      }
      return keys;
    },
    [loadAllChildren, loadMoreRoots, readData],
  );

  return {
    data,
    previousData,
    isError,
    refetch,
    tableLoading: isLoading || loadingPhase !== 'idle',
    toolbarReady,
    loadChildren,
    loadMoreRoots,
    expandToLevel,
  };
}
