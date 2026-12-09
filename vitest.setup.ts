import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Unmount React trees and reset jsdom between tests.
afterEach(() => {
  cleanup();
});

// jsdom does not implement scrolling.
Element.prototype.scrollIntoView = function scrollIntoView() {};

// The app requests paths relative to the page, as a browser resolves them; Node's Request needs
// an absolute URL, so tests resolve them against the jsdom page.
const PageRequest = globalThis.Request;
globalThis.Request = class extends PageRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
  }
} as typeof Request;

// Tests never reach a network: a request no test answers fails as an unreachable service does.
globalThis.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
