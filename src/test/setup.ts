import '@testing-library/jest-dom';
import { vi } from 'vitest';

// JSDOM does not implement scrollIntoView; stub it out so components
// that call it in effects don't throw in tests.
Element.prototype.scrollIntoView = vi.fn();

// Allow window.location.href assignments without jsdom navigation errors
Object.defineProperty(window, 'location', {
  writable: true,
  value: {
    href: 'http://localhost/',
    pathname: '/',
    hostname: 'localhost',
    protocol: 'http:',
    origin: 'http://localhost',
    search: '',
    hash: '',
    assign: vi.fn(),
    replace: vi.fn(),
    reload: vi.fn(),
  },
});
