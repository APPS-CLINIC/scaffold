import { Navigate, createBrowserRouter } from 'react-router-dom';
import { buildNavigationItemRoutes } from './buildNavigationItemRoutes';
import { ErrorLayout } from './ErrorLayout';
import { RootLayout } from './RootLayout';
import { getNavigationSectionDefaultPath, navigationManifest } from './navigation';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SectionPage } from './pages/SectionPage';
import { getPageRouteLoader, getSectionDetailRoutes } from './pageRoutes/pageRouteRegistry';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      // Until the Facilities backend exists, every build serves the simulated preview here.
      // Mirrors FACILITIES_PREVIEW_PATH, which is not imported so src/dev stays in its own
      // lazy chunk.
      {
        path: 'facilities/:facilityId?',
        caseSensitive: true,
        lazy: async () => {
          const { FacilitiesPreviewPage } = await import('@/dev/facilities/FacilitiesPreviewPage');
          return { Component: FacilitiesPreviewPage };
        },
      },
      // A facility's chart, opened from the facility's details. Mirrors facilityChartPath.
      {
        path: 'facilities/:facilityId/chart',
        caseSensitive: true,
        lazy: async () => {
          const { FacilityChartPreviewPage } =
            await import('@/dev/facilities/FacilityChartPreviewPage');
          return { Component: FacilityChartPreviewPage };
        },
      },
      // Navigation metadata is configured once. Each section is one nested
      // route tree: the bare section path is its index route (redirecting to
      // the default destination when the section has items), navigation items
      // are static child segments, and section-owned detail routes (e.g.
      // ':id') follow — React Router ranks static segments above dynamic
      // ones, so static destinations always outrank a context parameter.
      ...navigationManifest.sections
        .filter((section) => section.path !== '/')
        .map((section) => ({
          path: section.path,
          caseSensitive: true,
          children: [
            section.sidebar.items.length > 0
              ? {
                  index: true,
                  element: <Navigate to={getNavigationSectionDefaultPath(section)} replace />,
                }
              : { index: true, element: <SectionPage titleKey={section.labelKey} /> },
            ...buildNavigationItemRoutes(section.sidebar.items, {
              routeIdPrefix: `section:${section.id}`,
              getLazy: (item) => getPageRouteLoader(section.id, item.id),
            }),
            // The detail route literal (e.g. customers.pageRoutes.tsx) owns caseSensitive itself.
            ...getSectionDetailRoutes(section.id),
          ],
        })),
    ],
  },
  // Error routes live OUTSIDE RootLayout on purpose: no top bar, menu or
  // footer — they render on ErrorLayout's full-width/height canvas instead.
  // /403 and /404 are navigable directly (e.g. after an API 403), and the
  // catch-all renders the 404 for any unknown URL. NOTE: keep exactly one
  // '*' route in the whole config — a leftover '*' inside RootLayout's
  // children would shadow this one and pull the 404 back into the layout.
  {
    element: <ErrorLayout />,
    children: [
      { path: '/403', element: <ForbiddenPage /> },
      { path: '/404', element: <NotFoundPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
