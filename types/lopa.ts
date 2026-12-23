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

export interface AircraftConfig {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  zones: ZoneRect[];
  catalog: CatalogCategory[];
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
  
}
