import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  AircraftConfig,
  CatalogCategory,
  ItemSubType,
  PlacedItem,
} from '../types/lopa';
import {
  DOCK_Y,
  findOriginalDockX,
  getDockXPosition,
} from '../utils/layoutMath';
import DashedRectangle from './DashedRectangle';
import DraggableSquare from './DraggableSquare';

interface LopaCanvasProps {
  aircraft: AircraftConfig;
  activeCategory: CatalogCategory;
  squares: PlacedItem[];
  spawnerKeys: Record<string, string>;
  rulerHeight: number;
  zoom: number;
  isMobile: boolean;
  isHandToolActive: boolean;
  onSpawnItem: (
    sub: ItemSubType,
    category: CatalogCategory,
    x: number,
    y: number
  ) => void;
  onPlaceInZone: (
    squareId: string,
    rectId: string,
    finalX: number,
    finalY: number
  ) => void;
  onClearZone: (squareId: string) => void;
  onDestroyItem: (squareId: string) => void;
}

export default function LopaCanvas({
  aircraft,
  activeCategory,
  squares,
  spawnerKeys,
  rulerHeight,
  zoom,
  isMobile,
  isHandToolActive,
  onSpawnItem,
  onPlaceInZone,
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
      {/* Spawner Dock Items */}
      {activeCategory.subTypes.map((sub, idx) => {
        const currentId = spawnerKeys[sub.id];
        const dockX = getDockXPosition(
          idx,
          activeCategory.subTypes.length,
          canvasWidth
        );

        const existingSquare = squares.find((sq) => sq.id === currentId);
        const activeSquare: PlacedItem = existingSquare ?? {
          id: currentId,
          isPlaced: false,
          parentRectId: null,
          xPos: dockX,
          yPos: DOCK_Y,
          typeConfig: {
            type: sub.id,
            label: sub.label,
            color: activeCategory.color,
            width: sub.width,
            height: sub.height,
          },
        };

        return (
          <DraggableSquare
            key={sub.id}
            item={activeSquare}
            allItems={squares}
            zones={zones}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            defaultSpawnX={dockX}
            defaultSpawnY={DOCK_Y}
            zoom={zoom}
            isMobile={isMobile}
            disabled={isHandToolActive}
            onPlacedInZone={onPlaceInZone}
            onClearZone={() => onClearZone(activeSquare.id)}
            onSpawnNext={() => onSpawnItem(sub, activeCategory, dockX, DOCK_Y)}
            onDestroy={() => onDestroyItem(activeSquare.id)}
            isDockMenuMode={!existingSquare}
          />
        );
      })}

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

      {/* Placed Interactive Squares */}
      {squares.map((square) => {
        const isMenuTemplate = activeCategory.subTypes.some(
          (sub) => spawnerKeys[sub.id] === square.id
        );
        if (isMenuTemplate) return null;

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