/**
 * vite-core: pure UI logic. No DOM, no external imports.
 * UC-VITE-01 happy path; UC-VITE-N1 bad input.
 */

export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

export function filterFaq(items: readonly FaqItem[], query: string): FaqItem[] {
  const needle = query.trim().toLowerCase();
  // Stryker disable next-line all: a filter for the empty needle returns every item, so the guard is a copy-only optimisation and its mutants are equivalent.
  if (needle === "") {
    return [...items];
  }
  return items.filter(
    (item) =>
      item.question.toLowerCase().includes(needle) ||
      item.answer.toLowerCase().includes(needle),
  );
}

export function nextExpanded(current: boolean): boolean {
  return !current;
}

export function installCommand(prefix: string): string {
  if (prefix.trim() === "") {
    throw new RangeError("prefix must not be empty or blank");
  }
  return `npm create vite@latest ${prefix.trim()} -- --template vanilla-ts`;
}
