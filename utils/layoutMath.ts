import { CatalogCategory, PlacedItem, ZoneRect } from '../types/lopa';

export const DOCK_Y = -60;
export const DOCK_ITEM_SPACING = 110;

export function getDockXPosition(
  index: number,
  totalCount: number,
  canvasWidth: number
): number {
  const totalWidth = (totalCount - 1) * DOCK_ITEM_SPACING;
  const startX = (canvasWidth - totalWidth) / 2;
  return startX + index * DOCK_ITEM_SPACING;
}

export function findOriginalDockX(
  typeId: string,
  catalog: CatalogCategory[],
  canvasWidth: number,
  fallbackX: number
): number {
  for (const group of catalog) {
    const subIdx = group.subTypes.findIndex((sub) => sub.id === typeId);
    if (subIdx !== -1) {
      return getDockXPosition(subIdx, group.subTypes.length, canvasWidth);
    }
  }
  return fallbackX;
}

interface AxisNeighbor {
  start: number;
  size: number;
}

function resolveAxisTopLeft(
  rawStart: number,
  itemSize: number,
  zoneStart: number,
  zoneSize: number,
  neighbors: AxisNeighbor[]
): number | null {
  'worklet';

  const DIRECT_STACK_THRESHOLD = 5;
  const minStart = zoneStart;
  const maxStart = zoneStart + zoneSize - itemSize;
  let pos = Math.max(minStart, Math.min(rawStart, maxStart));

  const sorted = [...neighbors].sort((a, b) => a.start - b.start);
  if (
    sorted.some((n) => Math.abs(pos - n.start) <= DIRECT_STACK_THRESHOLD)
  ) {
    return null;
  }

  let hasCollision = true;
  let safetyCounter = 0;

  while (hasCollision && safetyCounter < 10) {
    hasCollision = false;
    for (const neighbor of sorted) {
      const overlaps =
        pos < neighbor.start + neighbor.size && pos + itemSize > neighbor.start;
      if (overlaps) {
        hasCollision = true;
        const pushAfter = neighbor.start + neighbor.size;
        const pushBefore = neighbor.start - itemSize;
        pos =
          pos >= neighbor.start
            ? pushAfter <= maxStart
              ? pushAfter
              : pushBefore
            : pushBefore >= minStart
              ? pushBefore
              : pushAfter;
        break;
      }
    }
    safetyCounter++;
  }

  if (pos < minStart || pos > maxStart) {
    return null;
  }

  return pos;
}

export function resolveZoneDrop(
  dropLeft: number,
  dropTop: number,
  itemWidth: number,
  itemHeight: number,
  zone: ZoneRect,
  allItems: PlacedItem[],
  excludeItemId?: string,
  allowedZoneIds?: string[]
): { x: number; y: number } | null {
  'worklet';

  if (allowedZoneIds && !allowedZoneIds.includes(zone.id)) {
    return null;
  }

  if (itemWidth > zone.width || itemHeight > zone.height) {
    return null;
  }

  const isVertical = zone.height > zone.width;
  const neighbors = allItems.filter(
    (other) =>
      other.id !== excludeItemId &&
      !other.isDragging &&
      other.parentRectId === zone.id
  );

    if (!isVertical) {
    const finalX = resolveAxisTopLeft(
      dropLeft,
      itemWidth,
      zone.left,
      zone.width,
      neighbors.map((n) => ({ start: n.xPos, size: n.typeConfig.width }))
    );
    if (finalX === null) return null;

    const topY = zone.top;
    const midY = zone.top + (zone.height - itemHeight) / 2;
    const botY = zone.top + zone.height - itemHeight;

    // When the item reaches maximum row capacity for the zone (slack < 1 seat height),
    // always center it vertically in the middle of the zone.
    const remainingSlack = zone.height - itemHeight;
    if (remainingSlack < 38) {
      return { x: finalX, y: midY };
    }

    // Otherwise, snap Y to the nearest of: very top edge, middle, or very bottom edge
    const candidates = [topY, midY, botY];
    let snappedY = midY;
    let minDist = Math.abs(dropTop - midY);

    for (const candidate of candidates) {
      const dist = Math.abs(dropTop - candidate);
      if (dist < minDist) {
        minDist = dist;
        snappedY = candidate;
      }
    }

    return { x: finalX, y: snappedY };
  }


  const finalY = resolveAxisTopLeft(
    dropTop,
    itemHeight,
    zone.top,
    zone.height,
    neighbors.map((n) => ({ start: n.yPos, size: n.typeConfig.height }))
  );
  if (finalY === null) return null;
  return { x: zone.left + (zone.width - itemWidth) / 2, y: finalY };
}

export const PX_PER_STA = 2; // Matches Grid.tsx (200px = STA 100)

export function formatTopLeftReadout(x: number, y: number): string {
  'worklet';
  const sta = Math.round(x / PX_PER_STA);
  const yCoord = Math.round(y);
  return `STA ${sta}, Y ${yCoord}`;
}

export const Y_SCALE_FACTOR = 1; // this is where you visually change width

export function toVisualY(logicalY: number, yScale = Y_SCALE_FACTOR): number {
  'worklet';
  return logicalY * yScale;
}

// Function to convert into Px
type LengthUnit = 'mm' | 'cm' | 'm' | 'in';
const UNIT_FACTORS: Record<LengthUnit, number> = {
  in: 1,
  m: 1 / 0.0254,
  cm: 1 / 2.54,
  mm: 1 / 25.4,
};

export function Inch(value: number, unit: LengthUnit = 'in'): number {
  return value * UNIT_FACTORS[unit] * PX_PER_STA; // every inch is 2 pixels
}

// Allowed Zones for Draggable Squares:
export function isZoneAllowed(
  zoneId: string,
  allowedZoneIds?: string[]
): boolean {
  'worklet';
  if (!allowedZoneIds) return true;
  return allowedZoneIds.includes(zoneId);
}
