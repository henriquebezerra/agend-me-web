import { describe, it, expect } from 'vitest';
import { buildPageWindow } from '../paginationUtils';

describe('buildPageWindow', () => {
  it('returns empty array for 0 pages', () => {
    expect(buildPageWindow(1, 0)).toEqual([]);
  });

  it('returns [1] for single page', () => {
    expect(buildPageWindow(1, 1)).toEqual([1]);
  });

  it('shows all pages when total <= 5', () => {
    expect(buildPageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(buildPageWindow(2, 2)).toEqual([1, 2]);
  });

  it('shows ellipsis at end when current is near start', () => {
    // current=1, total=10 → 1 2 … 10
    expect(buildPageWindow(1, 10)).toEqual([1, 2, '...', 10]);
  });

  it('shows ellipsis at start when current is near end', () => {
    // current=10, total=10 → 1 … 9 10
    expect(buildPageWindow(10, 10)).toEqual([1, '...', 9, 10]);
  });

  it('shows ellipsis on both sides when current is in the middle', () => {
    // current=5, total=12 → 1 … 4 5 6 … 12
    expect(buildPageWindow(5, 12)).toEqual([1, '...', 4, 5, 6, '...', 12]);
  });

  it('no leading ellipsis when range starts at 2', () => {
    // current=2, total=10 → 1 2 3 … 10
    expect(buildPageWindow(2, 10)).toEqual([1, 2, 3, '...', 10]);
  });

  it('no trailing ellipsis when range ends at total-1', () => {
    // current=9, total=10 → 1 … 8 9 10
    expect(buildPageWindow(9, 10)).toEqual([1, '...', 8, 9, 10]);
  });

  it('shows all when total=6, current=3', () => {
    // 6 pages > 5, but range 2..4 makes 1,2,3,4,…,6
    expect(buildPageWindow(3, 6)).toEqual([1, 2, 3, 4, '...', 6]);
  });

  it('handles current=1 total=6', () => {
    // 1 2 … 6
    expect(buildPageWindow(1, 6)).toEqual([1, 2, '...', 6]);
  });

  it('never includes duplicates', () => {
    for (let total = 6; total <= 20; total++) {
      for (let current = 1; current <= total; current++) {
        const win = buildPageWindow(current, total);
        const nums = win.filter((x) => x !== '...') as number[];
        const unique = new Set(nums);
        expect(unique.size).toBe(nums.length);
      }
    }
  });

  it('always starts with 1 and ends with total (when total > 1)', () => {
    for (let total = 2; total <= 20; total++) {
      const win = buildPageWindow(total, total);
      expect(win[0]).toBe(1);
      expect(win[win.length - 1]).toBe(total);
    }
  });

  it('current page is always in the window', () => {
    for (let total = 6; total <= 15; total++) {
      for (let current = 1; current <= total; current++) {
        const win = buildPageWindow(current, total);
        expect(win).toContain(current);
      }
    }
  });
});
