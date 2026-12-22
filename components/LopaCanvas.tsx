import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AircraftConfig, PlacedItem } from '../types/lopa';
import { DOCK_Y, findOriginalDockX } from '../utils/layoutMath';
import DashedRectangle from './DashedRectangle';
import DraggableSquare from './DraggableSquare';

interface LopaCanvasProps {
  aircraft: AircraftConfig;
  squares: PlacedItem[];
  rulerHeight: number;
  zoom: number;
  isMobile: boolean;
  isHandToolActive: boolean;
  onPlaceInZone: (
    squareId: string,
    rectId: string,
    finalX: number,
    finalY: number
  ) => void;
  onDragMove: (squareId: string, x: number, y: number) => void;
  onClearZone: (squareId: string) => void;
  onDestroyItem: (squareId: string) => void;
}

export default function LopaCanvas({
  aircraft,
  squares,
  rulerHeight,
  zoom,
  isMobile,
  isHandToolActive,
  onPlaceInZone,
  onDragMove,
  onClearZone,
  onDestroyItem,
}: LopaCanvasProps) {
  const { canvasWidth, canvasHeight, zones, catalog } = aircraft;

  return (
    <View
      pointerEvents={isHandToolActive ? 'none' : 'box-none'}
      style={[
        styles.overlayRoot,
        {
          top: isMobile ? 0 : rulerHeight * zoom,
          left: isMobile ? rulerHeight * zoom : 0,
          width: canvasWidth,
          height: canvasHeight,
          // @ts-ignore - supported on React Native Web & modern RN
          transformOrigin: 'top left',
          transform: isMobile
            ? [
                { translateX: canvasHeight * zoom },
                { rotate: '90deg' },
                { scale: zoom },
              ]
            : [{ scale: zoom }],
        },
      ]}>
      {/* Dashed Drop Zones */}
      {zones.map((rect) => (
        <View
          key={rect.id}
          pointerEvents="none"
          style={[
            styles.rectWrapper,
            {
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            },
          ]}>
          <Text style={styles.rectLabel}>{rect.label}</Text>
          <DashedRectangle width={rect.width} height={rect.height} />
        </View>
      ))}

      {/* Placed Interactive Squares (succumb to zoom & mobile rotation) */}
      {squares.map((square) => {
        const originalDockX = findOriginalDockX(
          square.typeConfig.type,
          catalog,
          canvasWidth,
          square.xPos
        );

        return (
          <DraggableSquare
            key={square.id}
            item={square}
            allItems={squares}
            zones={zones}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            defaultSpawnX={originalDockX}
            defaultSpawnY={DOCK_Y}
            zoom={zoom}
            isMobile={isMobile}
            disabled={isHandToolActive}
            onPlacedInZone={onPlaceInZone}
            onDragMove={onDragMove}
            onClearZone={() => onClearZone(square.id)}
            onSpawnNext={() => {}}
            onDestroy={() => onDestroyItem(square.id)}
            isDockMenuMode={false}
          />
        );
      })}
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
    position: 'absolute',
    top: -18,
    fontSize: 11,
    fontWeight: '600',
    color: '#6C7A89',
    textTransform: 'uppercase',
  },
});
