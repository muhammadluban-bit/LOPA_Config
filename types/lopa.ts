export type ItemCategoryType = 'lavatory' | 'galley' | 'seating';

export interface ItemSubType {
  id: string;
  label: string;
  width: number;
  height: number;
  allowedZoneIds?: string[];
}

export interface CatalogCategory {
  category: ItemCategoryType;
  label: string;
  color: string;
  subTypes: ItemSubType[];
}

export interface ZoneRect {
  id: string;
  label: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface SeatGridState {
  cols: number;
  rows: number;
  customColumnPitchesPx: Record<number, number>;
  toggledSlots: Record<string, boolean>;
}

export interface PlacedItem {
  id: string;
  isPlaced: boolean;
  isDragging?: boolean;
  parentRectId: string | null;
  xPos: number;
  yPos: number;
  typeConfig: {
    type: string;
    label: string;
    color: string;
    width: number;
    height: number;
    allowedZoneIds?: string[];
  };
  seatGridState?: SeatGridState;
}

export interface FuselageConfig {
  startY?: number;
  constantStartSta: number;
  constantEndSta: number;
  constantHeight: number;

  // Optional curvature adjustments
  noseCurvature?: number;
  tailCurvature?: number;

  // Independent white masking
  whiteNoseEndSta: number;
  whiteTailStartSta: number;

  cockpit?: {
    startSta: number;
    endSta: number;
    color: string;
  };

  tail?: {
    startSta: number;
    endSta: number;
    fillColor: string;
    outlineColor: string;
  };
  
  maskX?: number;
  maskY?: number;
  maskWidth?: number;
  maskHeight?: number;
}

export interface AircraftConfig {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  zones: ZoneRect[];
  catalog: CatalogCategory[];
  fuselage?: FuselageConfig;
}
