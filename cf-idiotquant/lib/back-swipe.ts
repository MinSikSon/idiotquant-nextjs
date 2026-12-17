export type SwipePoint = { x: number; y: number };

export function backSwipe(start: SwipePoint, end: SwipePoint, width: number) {
  const dx = end.x - start.x;
  const distance = Math.abs(dx);
  const dy = Math.abs(end.y - start.y);
  const cancelled = dy > 12 && dy > distance;
  const offset = !cancelled && distance > 12 && distance > dy * 1.5 ? dx : 0;
  const threshold = Math.min(120, Math.max(80, width * .25));
  return { cancelled, offset, dismiss: offset !== 0 && distance > dy * 2 && distance >= threshold };
}
