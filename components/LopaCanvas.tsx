import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AircraftConfig, PlacedItem } from '../types/lopa';
import { Y_SCALE_FACTOR } from '../utils/layoutMath';
import DashedRectangle from './DashedRectangle';
import DraggableSquare from './DraggableSquare';
import FuselageMask from './FuselageMask';

interface LopaCanvasProps {
  aircraft: AircraftConfig;
  squares: PlacedItem[];
  rulerHeight: number;
  zoom: number;
  isMobile: boolean;
  isHandToolActive: boolean;
  yScale?: number;
  highlightedZoneIds: string[] | null;
  highlightColor?:string;
  onDragStateChange: (
    allowedZoneIds: string[] | null,
    color?: string
   ) => void;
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
  yScale = Y_SCALE_FACTOR,
  highlightedZoneIds,
  highlightColor,
  onDragStateChange,
  onPlaceInZone,
  onDragMove,
  onClearZone,
  onDestroyItem,
}: LopaCanvasProps) {
  const { canvasWidth, canvasHeight, zones } = aircraft;
  const visualCanvasHeight = canvasHeight * yScale;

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
      ]}>
      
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
            ]}>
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

      {/* Placed Interactive Squares */}
      {squares.map((square) => (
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
      ))}
      {/* TOPMOST FUSELAGE MASK */}
      {aircraft.fuselage && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: canvasWidth,
            height: canvasHeight * yScale,
            zIndex: 9999,
            elevation: 9999,
          }}
        >
          <FuselageMask
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight * yScale}
            config={aircraft.fuselage}
          />
        </View>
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
    position: 'absolute',
    top: -18,
    fontSize: 11,
    fontWeight: '600',
    color: '#6C7A89',
    textTransform: 'uppercase',
  },
});
