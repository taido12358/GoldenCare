/**
 * Shared date formatting utilities for display in Vietnamese UI.
 * All functions accept an ISO date string (YYYY-MM-DD or full ISO).
 */

/** Returns "D/M" — e.g. 5/3 */
export function formatShort(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Returns "DD/MM" with zero-padding — e.g. 05/03 */
export function formatMedium(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
}

/** Returns "DD/MM/YYYY" — e.g. 05/03/2025 */
export function formatFull(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
}
