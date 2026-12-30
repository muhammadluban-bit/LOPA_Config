import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AircraftConfig, PlacedItem, SeatGridState } from '../types/lopa';
import { Y_SCALE_FACTOR } from '../utils/layoutMath';
import DashedRectangle from './DashedRectangle';
import DraggableSquare from './DraggableSquare';
import FuselageMask from './FuselageMask';
import {
  ManualSpacingContainer,
  ManualSpacingContainerHandle,
} from './ManualSpacingContainer';

interface LopaCanvasProps {
  aircraft: AircraftConfig;
  squares: PlacedItem[];
  rulerHeight: number;
  zoom: number;
  isMobile: boolean;
  isHandToolActive: boolean;
  yScale?: number;
  highlightedZoneIds: string[] | null;
  highlightColor?: string;
  onDragStateChange: (allowedZoneIds: string[] | null, color?: string) => void;
  onPlaceInZone: (
    squareId: string,
    rectId: string,
    finalX: number,
    finalY: number
  ) => void;
  onDragMove: (squareId: string, x: number, y: number) => void;
  onClearZone: (squareId: string) => void;
  onDestroyItem: (squareId: string) => void;
  onUpdateDimensions?: (
    squareId: string,
    nextX: number,
    nextY: number,
    nextWidth: number,
    nextHeight: number,
    seatGridState: SeatGridState
  ) => void;
  onSeatSelectionChange?: (
    squareId: string,
    selectedCols: number[],
    customColumnPitchesPx: Record<number, number>
  ) => void;
  onSeatBlockRef?: (
    squareId: string,
    ref: ManualSpacingContainerHandle | null
  ) => void;
}

export default function LopaCanvas({
  aircraft,
  squares,
  rulerHeight,
  zoom,
  isMobile,
  isHandToolActive,
  yScale = Y_SCALE_FACTOR,
  highlightedZoneIds,
  highlightColor,
  onDragStateChange,
  onPlaceInZone,
  onDragMove,
  onClearZone,
  onDestroyItem,
  onUpdateDimensions,
  onSeatSelectionChange,
  onSeatBlockRef,
}: LopaCanvasProps) {
  const { canvasWidth, canvasHeight, zones } = aircraft;
  const visualCanvasHeight = canvasHeight * yScale;

  // Precompute continuous left-to-right row numbering offset & zone rowPrefix per seat block
  const seatMetaById = React.useMemo(() => {
    const meta: Record<string, { colOffset: number; rowPrefix: string }> = {};
    const zonesById: Record<string, (typeof zones)[number]> = {};
    zones.forEach((z) => {
      zonesById[z.id] = z;
    });

    const seatBlocksByZone: Record<string, PlacedItem[]> = {};
    squares.forEach((sq) => {
      if (sq.typeConfig.seatConfig && sq.parentRectId) {
        if (!seatBlocksByZone[sq.parentRectId]) {
          seatBlocksByZone[sq.parentRectId] = [];
        }
        seatBlocksByZone[sq.parentRectId].push(sq);
      }
    });

    Object.entries(seatBlocksByZone).forEach(([zoneId, zoneBlocks]) => {
      const sortedLeftToRight = [...zoneBlocks].sort(
        (a, b) => a.xPos - b.xPos
      );
      const prefix = zonesById[zoneId]?.rowPrefix ?? 'C';
      let runningCols = 0;

      sortedLeftToRight.forEach((block) => {
        meta[block.id] = {
          colOffset: runningCols,
          rowPrefix: prefix,
        };
        runningCols +=
          block.seatGridState?.cols ??
          block.typeConfig.seatConfig?.initialCols ??
          1;
      });
    });

    return meta;
  }, [squares, zones]);

  return (
    <View
      pointerEvents={isHandToolActive ? 'none' : 'box-none'}
      style={[
        styles.overlayRoot,
        {
          top: isMobile ? 0 : rulerHeight * zoom,
          left: isMobile ? rulerHeight * zoom : 0,
          width: canvasWidth,
          height: visualCanvasHeight,
          // @ts-ignore - supported on React Native Web & modern RN
          transformOrigin: 'top left',
          transform: isMobile
            ? [
                { translateX: visualCanvasHeight * zoom },
                { rotate: '90deg' },
                { scale: zoom },
              ]
            : [{ scale: zoom }],
        },
      ]}
    >
      {/* Dashed Drop Zones */}
      {zones.map((rect) => {
        const visualTop = rect.top * yScale;
        const visualHeight = rect.height * yScale;
        const isHighlighted = highlightedZoneIds?.includes(rect.id) ?? false;

        return (
          <View
            key={rect.id}
            pointerEvents="none"
            style={[
              styles.rectWrapper,
              {
                top: visualTop,
                left: rect.left,
                width: rect.width,
                height: visualHeight,
              },
            ]}
          >
            <Text style={styles.rectLabel}>{rect.label}</Text>
            <DashedRectangle
              width={rect.width}
              height={visualHeight}
              isHighlighted={isHighlighted}
              highlightColor={highlightColor}
            />
          </View>
        );
      })}

      {/* FUSELAGE MASK (Below placed items so seat menus never clip) */}
      {aircraft.fuselage && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: canvasWidth,
            height: canvasHeight * yScale,
            zIndex: 5,
            elevation: 5,
          }}
        >
          <FuselageMask
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight * yScale}
            config={aircraft.fuselage}
          />
        </View>
      )}

      {/* Placed Interactive Squares & Seat Containers (Topmost Layer) */}
      {squares.map((square) =>
        square.typeConfig.seatConfig ? (
          <ManualSpacingContainer
            key={square.id}
            ref={(ref) => onSeatBlockRef?.(square.id, ref)}
            item={square}
            allItems={squares}
            zones={zones}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            zoom={zoom}
            yScale={yScale}
            isMobile={isMobile}
            disabled={isHandToolActive}
            rowPrefix={seatMetaById[square.id]?.rowPrefix ?? 'C'}
            colOffset={seatMetaById[square.id]?.colOffset ?? 0}
            onDragStateChange={onDragStateChange}
            onPlacedInZone={onPlaceInZone}
            onDragMove={onDragMove}
            onClearZone={onClearZone}
            onDestroy={onDestroyItem}
            onDimensionsChange={onUpdateDimensions}
            onSelectionChange={onSeatSelectionChange}
          />
        ) : (
          <DraggableSquare
            key={square.id}
            item={square}
            allItems={squares}
            zones={zones}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            defaultSpawnX={square.xPos}
            defaultSpawnY={square.yPos}
            zoom={zoom}
            yScale={yScale}
            isMobile={isMobile}
            disabled={isHandToolActive}
            onDragStateChange={onDragStateChange}
            onPlacedInZone={onPlaceInZone}
            onDragMove={onDragMove}
            onClearZone={() => onClearZone(square.id)}
            onSpawnNext={() => {}}
            onDestroy={() => onDestroyItem(square.id)}
            isDockMenuMode={false}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    overflow: 'visible',
    zIndex: 10,
  },
  rectWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rectLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6C7A89',
    textTransform: 'uppercase',
    textAlign: 'center',
    zIndex: 1,
  },
});
