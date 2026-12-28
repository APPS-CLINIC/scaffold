import { basename } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import svgr from 'vite-plugin-svgr';

/**
 * Prepares an icon exported from Figma: its shapes take the colour of the text around it, and
 * the drawing carries the name of its file. White parts and gradients stay as they are.
 */
function prepareIcon(svg: string, _config: unknown, { filePath = '' }: { filePath?: string }) {
  return svg
    .replace(/\b(fill|stroke)="(?!none"|white"|#fff"|#ffffff"|url\()[^"]*"/gi, '$1="currentColor"')
    .replace('<svg', `<svg data-icon="${basename(filePath, '.svg')}"`);
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      // `import Icon from './icon.svg?react'` gives a component.
      svgr({
        svgrOptions: {
          plugins: [prepareIcon, '@svgr/plugin-jsx'],
          icon: 24,
          svgProps: {
            'aria-hidden': "{!props['aria-label']}",
            role: "{props['aria-label'] ? 'img' : undefined}",
          },
        },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      target: 'es2022',
      sourcemap: true,
      rollupOptions: {
        output: {
          // Split heavy, rarely-changing vendor code into long-lived cacheable chunks.
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'redux-vendor': ['@reduxjs/toolkit', 'react-redux', 'reselect'],
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET ?? 'http://localhost:8765',
          changeOrigin: true,
        },
      },
    },
    test: {
      // Tests run against a repo-local double instead of the real design system; see
      // src/test/iwaDouble/index.js. Type checking and the build still use the package.
      alias: {
        'iwa-react-components': fileURLToPath(
          new URL('./src/test/iwaDouble/index.js', import.meta.url),
        ),
      },
      globals: true,
      environment: 'jsdom',
      // Page tests render the real design system in the work repo, which runs them many times
      // slower than this repo's test double does.
      testTimeout: 15_000,
      setupFiles: ['./vitest.setup.ts'],
      css: false,
      restoreMocks: true,
      server: {
        deps: {
          // The IWA package ships untranspiled ESM with directory-style
          // subpath imports; inlining lets Vite resolve them in tests.
          inline: ['iwa-react-components'],
        },
      },
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/**/*.d.ts'],
      },
    },
  };
});
