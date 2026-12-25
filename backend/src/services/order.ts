export interface Ordered { id: string; order: number }

export const ORDER_STEP = 1000;
const MIN_GAP = 0.0001;

/**
 * Fractional ordering: place an item between its previous and next sibling.
 * A null previous neighbor means "start"; a null next neighbor means "end".
 */
export function computeOrder(prev: number | null, next: number | null): number {
  if (prev === null && next === null) return ORDER_STEP;
  if (prev === null) return (next as number) - ORDER_STEP;
  if (next === null) return prev + ORDER_STEP;
  return (prev + next) / 2;
}

/** Assign well-spaced, finite order values while keeping the same list order. */
export function renormalize<T extends Ordered>(items: T[]): (T & { order: number })[] {
  return items.map((item, index) => ({ ...item, order: index * ORDER_STEP }));
}

/** True when renormalization is needed for the new gap. */
export function needsRenormalize(prev: number | null, next: number | null): boolean {
  if (prev === null || next === null) return false;
  return Math.abs(next - prev) < MIN_GAP * 10;
}

export function resolveOrder(
  siblings: Ordered[],
  movedId: string,
  beforeId: string | null,
  afterId: string | null,
): { order: number; renormalize: boolean } {
  const others = siblings.filter((item) => item.id !== movedId).sort((a, b) => a.order - b.order);
  const prev = beforeId ? others.find((item) => item.id === beforeId) : null;
  const next = afterId ? others.find((item) => item.id === afterId) : null;

  if ((beforeId && !prev) || (afterId && !next)) {
    throw new Error('INVALID_NEIGHBOR');
  }

  const prevOrder = prev ? prev.order : null;
  const nextOrder = next ? next.order : null;
  const order = computeOrder(prevOrder, nextOrder);
  return { order, renormalize: needsRenormalize(prevOrder, nextOrder) };
}
