import type { ReactElement } from 'react';
import { matchRoutes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { customerFacilitiesPath, facilityPath } from '@/features/facilities/facilityPath';
import { getNavigationContextDefaultItemPath, navigationManifest } from '@/routes/navigation';
import { router } from './router';

describe('application router manifest integration', () => {
  it('derives application section routes from the unified manifest', () => {
    const applicationRoute = router.routes[0];
    const configuredSectionPaths = navigationManifest.sections
      .filter((section) => section.path !== '/')
      .map((section) => section.path);
    const routedSectionPaths = applicationRoute?.children
      ?.map((route) => route.path)
      .filter((path): path is string => typeof path === 'string');

    expect(routedSectionPaths).toEqual(configuredSectionPaths);
  });

  it('serves a facility on its own page, under its customer, without the navigation', async () => {
    const facilityRoute = 'customers/:customerId/facilities/:facilityId/*';
    for (const path of [facilityPath('23997', '1006'), facilityPath('23997', '1006', 'chart')]) {
      const matches = matchRoutes(router.routes, path);
      expect(matches?.at(-1)?.route.path).toBe(facilityRoute);
      expect(matches?.at(-1)?.params).toMatchObject({ customerId: '23997', facilityId: '1006' });
      const layout = (matches?.[0]?.route as { element?: ReactElement<{ navigation?: boolean }> })
        ?.element;
      expect(layout?.props.navigation).toBe(false);
    }
    // The customer's own pages keep their layout with the navigation.
    const limits = matchRoutes(router.routes, customerFacilitiesPath('23997'));
    expect(limits?.at(-1)?.route.path).not.toBe(facilityRoute);
    const customerLayout = (
      limits?.[0]?.route as { element?: ReactElement<{ navigation?: boolean }> }
    )?.element;
    expect(customerLayout?.props.navigation).not.toBe(false);
    // Facility pages are not served without a customer any more.
    for (const retired of ['/facilities', '/facilities/1006/details', '/dev/facilities']) {
      expect(matchRoutes(router.routes, retired)?.at(-1)?.route.path).toBe('*');
    }
    expect(navigationManifest.sections.map((section) => section.path)).not.toContain('/facilities');

    vi.stubEnv('DEV', false);
    vi.resetModules();
    try {
      const { router: productionRouter } = await import('./router');
      expect(
        matchRoutes(productionRouter.routes, facilityPath('23997', '1006'))?.at(-1)?.route.path,
      ).toBe(facilityRoute);
      productionRouter.dispose();
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it('places configured static customer destinations before the dynamic detail route', () => {
    const applicationRoute = router.routes[0];
    const customersSection = navigationManifest.sections.find(
      (section) => section.id === 'customers',
    );
    const customerContext = customersSection?.context;
    const customersRoute = applicationRoute?.children?.find(
      (route) => route.path === customersSection?.path,
    );
    const childPaths = customersRoute?.children
      ?.map((route) => route.path)
      .filter((path): path is string => typeof path === 'string');

    expect(childPaths?.slice(0, customersSection?.sidebar.items.length)).toEqual(
      customersSection?.sidebar.items.map((item) => item.segment),
    );
    expect(childPaths?.at(-1)).toBe(`:${customerContext?.parameter}`);
  });

  it('adds the configured context default as the detail route index', () => {
    const customersSection = navigationManifest.sections.find(
      (section) => section.id === 'customers',
    );
    const customerContext = customersSection?.context;
    const customersRoute = router.routes[0]?.children?.find(
      (route) => route.path === customersSection?.path,
    );
    const customerDetailRoute = customersRoute?.children?.find(
      (route) => route.path === `:${customerContext?.parameter}`,
    );

    expect(customerDetailRoute?.children?.[0]?.index).toBe(true);
    expect(customerContext && getNavigationContextDefaultItemPath(customerContext)).toBe(
      'general-data',
    );
  });

  it('rejects non-canonical route casing just like the pathname resolver', () => {
    const matches = matchRoutes(router.routes, '/CUSTOMERS/42/GENERAL-DATA');

    expect(matches?.some((match) => match.route.path === '/customers')).toBe(false);
    expect(matches?.some((match) => match.route.path === ':id')).toBe(false);
    expect(matches?.at(-1)?.route.path).toBe('*');
  });
});
