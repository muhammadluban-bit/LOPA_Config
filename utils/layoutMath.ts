import { CatalogCategory } from '../types/lopa';

export const DOCK_Y = -60;
export const DOCK_ITEM_SPACING = 110;

export function getDockXPosition(//render the sub-categories
  index: number,
  totalCount: number,
  canvasWidth: number
): number {
  const totalWidth = (totalCount - 1) * DOCK_ITEM_SPACING;
  const startX = (canvasWidth - totalWidth) / 2;
  return startX + index * DOCK_ITEM_SPACING;
}

export function findOriginalDockX(//find original dock X position of sub type (e.g. Lav A)
  typeId: string,   //subType ID e.g. lav D
  catalog: CatalogCategory[], //e.g. LAV, SEA, GAL
  canvasWidth: number,
  fallbackX: number
): number {
  for (const group of catalog) {
    const subIdx = group.subTypes.findIndex((sub) => sub.id === typeId);
    if (subIdx !== -1) {//(double negative) i.e. for all subtypes found in dock, return it's position:
      return getDockXPosition(subIdx, group.subTypes.length, canvasWidth);
    }
  }
  return fallbackX;
}
