import { useState, useCallback } from 'react';
import { AIRCRAFT_CONFIGS } from '../data/aircraftConfigs';
import { CatalogCategory, ItemSubType, PlacedItem, SeatGridState } from '../types/lopa';

let spawnCounter = 0;
const makeSpawnId = (subTypeId: string) =>
  `spawn-${subTypeId}-${Date.now()}-${++spawnCounter}`;

function buildInitialSpawnerKeys(): Record<string, string> {
  const keys: Record<string, string> = {};
  Object.values(AIRCRAFT_CONFIGS).forEach((aircraft) =>
    aircraft.catalog.forEach((cat) =>
      cat.subTypes.forEach((sub) => {
        if (!keys[sub.id]) keys[sub.id] = makeSpawnId(sub.id);
      })
    )
  );
  return keys;
}

export function useLopaCanvas(initialAircraftId = 'a320') {
  const [selectedAircraftId, setSelectedAircraftId] = useState(initialAircraftId);
  const [activeCategoryIdx, setActiveCategoryIdx] = useState(0);

  const [layoutsByAircraft, setLayoutsByAircraft] = useState<
    Record<string, PlacedItem[]>
  >({});

  const [spawnerKeys, setSpawnerKeys] = useState<Record<string, string>>(
    buildInitialSpawnerKeys
  );

  const aircraftConfig = AIRCRAFT_CONFIGS[selectedAircraftId];

  const activeAircraft = {
    ...aircraftConfig,
    zones: aircraftConfig.zones.map((zone) => ({
      ...zone,
      top: zone.top + (aircraftConfig.fuselage?.startY ?? 0),
    })),
  };

  const activeCategory =
    activeAircraft.catalog[activeCategoryIdx] ?? activeAircraft.catalog[0];
  const squares = layoutsByAircraft[selectedAircraftId] ?? [];

  const selectAircraft = useCallback((aircraftId: string) => {
    setSelectedAircraftId(aircraftId);
    setActiveCategoryIdx(0);
  }, []);

  const updateCurrentSquares = useCallback(
    (updater: (prev: PlacedItem[]) => PlacedItem[]) => {
      setLayoutsByAircraft((prev) => ({
        ...prev,
        [selectedAircraftId]: updater(prev[selectedAircraftId] ?? []),
      }));
    },
    [selectedAircraftId]
  );

  const spawnItem = useCallback(
    (sub: ItemSubType, category: CatalogCategory, x: number, y: number) => {
      const activeId = spawnerKeys[sub.id] ?? makeSpawnId(sub.id);

      updateCurrentSquares((prev) => {
        if (prev.some((sq) => sq.id === activeId)) return prev;
        return [
          ...prev,
          {
            id: activeId,
            isPlaced: false,
            parentRectId: null,
            xPos: x,
            yPos: y,
            typeConfig: {
              type: sub.id,
              label: sub.label,
              color: category.color,
              width: sub.width,
              height: sub.height,
              seatConfig: sub.seatConfig,
            },
          },
        ];
      });

      setSpawnerKeys((prev) => ({ ...prev, [sub.id]: makeSpawnId(sub.id) }));
    },
    [spawnerKeys, updateCurrentSquares]
  );

  const placeInZone = useCallback(
    (squareId: string, rectId: string, finalX: number, finalY: number) => {
      updateCurrentSquares((prev) =>
        prev.map((sq) =>
          sq.id === squareId
            ? {
                ...sq,
                isPlaced: true,
                isDragging: false,
                parentRectId: rectId,
                xPos: finalX,
                yPos: finalY,
              }
            : sq
        )
      );
    },
    [updateCurrentSquares]
  );

  const clearZone = useCallback(
    (squareId: string) => {
      updateCurrentSquares((prev) =>
        prev.map((sq) =>
          sq.id === squareId ? { ...sq, isDragging: true } : sq
        )
      );
    },
    [updateCurrentSquares]
  );

  const updateItemPosition = useCallback(
    (squareId: string, x: number, y: number) => {
      updateCurrentSquares((prev) =>
        prev.map((sq) =>
          sq.id === squareId ? { ...sq, xPos: x, yPos: y } : sq
        )
      );
    },
    [updateCurrentSquares]
  );

  const updateItemDimensions = useCallback(
    (
      squareId: string,
      nextX: number,
      nextY: number,
      nextWidth: number,
      nextHeight: number,
      seatGridState: SeatGridState
    ) => {
      updateCurrentSquares((prev) =>
        prev.map((sq) =>
          sq.id === squareId
            ? {
                ...sq,
                xPos: nextX,
                yPos: nextY,
                typeConfig: {
                  ...sq.typeConfig,
                  width: nextWidth,
                  height: nextHeight,
                },
                seatGridState,
              }
            : sq
        )
      );
    },
    [updateCurrentSquares]
  );

  const destroyItem = useCallback(
    (squareId: string) => {
      updateCurrentSquares((prev) => prev.filter((sq) => sq.id !== squareId));
    },
    [updateCurrentSquares]
  );

  const spawnPlacedItem = useCallback(
    (
      sub: ItemSubType,
      category: CatalogCategory,
      rectId: string,
      finalX: number,
      finalY: number
    ) => {
      const newId = makeSpawnId(sub.id);
      updateCurrentSquares((prev) => [
        ...prev,
        {
          id: newId,
          isPlaced: true,
          parentRectId: rectId,
          xPos: finalX,
          yPos: finalY,
          typeConfig: {
            type: sub.id,
            label: sub.label,
            color: category.color,
            width: sub.width,
            height: sub.height,
            allowedZoneIds: sub.allowedZoneIds,
            seatConfig: sub.seatConfig,
          },
        },
      ]);
    },
    [updateCurrentSquares]
  );

  return {
    activeAircraft,
    activeCategory,
    activeCategoryIdx,
    setActiveCategoryIdx,
    selectAircraft,
    squares,
    spawnerKeys,
    spawnItem,
    placeInZone,
    clearZone,
    updateItemPosition,
    updateItemDimensions,
    destroyItem,
    spawnPlacedItem,
  };
}
