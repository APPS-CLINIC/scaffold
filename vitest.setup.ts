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
// an absolute URL, so tests resolve them against the jsdom page. Node's Request may also refuse
// the page's AbortSignal, so the request is built without it and carries it as its own signal.
const PageRequest = globalThis.Request;
globalThis.Request = class extends PageRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const signal = init?.signal;
    super(
      typeof input === 'string' ? new URL(input, window.location.href) : input,
      signal ? { ...init, signal: undefined } : init,
    );
    if (signal) Object.defineProperty(this, 'signal', { value: signal });
  }
} as typeof Request;

// Tests never reach a network: a request no test answers fails as an unreachable service does.
globalThis.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
