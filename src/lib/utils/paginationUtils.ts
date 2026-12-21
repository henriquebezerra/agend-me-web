/**
 * Builds the page window array for a numeric paginator.
 *
 * Rules (1-based pages):
 * - Up to 5 total pages: show all numbers.
 * - More than 5: first + (current-1, current, current+1) + last,
 *   with '...' ellipsis where there are gaps.
 *
 * Example: current=5, total=12 → [1, '...', 4, 5, 6, '...', 12]
 */
export function buildPageWindow(
  current: number,
  total: number,
): (number | '...')[] {
  if (total <= 1) return total === 1 ? [1] : [];
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | '...')[] = [1];

  const rangeStart = Math.max(2, current - 1);
  const rangeEnd = Math.min(total - 1, current + 1);

  if (rangeStart > 2) pages.push('...');
  for (let i = rangeStart; i <= rangeEnd; i++) pages.push(i);
  if (rangeEnd < total - 1) pages.push('...');

  pages.push(total);
  return pages;
}
