import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { PlacedItem, ZoneRect } from '../types/lopa';
import { resolveZoneDrop, Y_SCALE_FACTOR } from '../utils/layoutMath';

interface DraggableSquareProps {
  item: PlacedItem;
  allItems: PlacedItem[];
  zones: ZoneRect[];
  canvasWidth: number;
  canvasHeight: number;
  defaultSpawnX: number;
  defaultSpawnY: number;
  zoom?: number;
  yScale?: number;
  isMobile?: boolean;
  disabled?: boolean;

  onDragStateChange?: (
    allowedZoneIds: string[] | null,
    color?: string
  ) => void;

  onPlacedInZone: (
    squareId: string,
    rectId: string,
    finalX: number,
    finalY: number
  ) => void;

  onDragMove?: (squareId: string, x: number, y: number) => void;
  onClearZone: (squareId: string) => void;
  onSpawnNext: () => void;
  onDestroy: (squareId: string) => void;
  isDockMenuMode?: boolean;
}

export default function DraggableSquare({
  item,
  allItems,
  zones,
  canvasWidth,
  canvasHeight,
  defaultSpawnX,
  defaultSpawnY,
  zoom = 1,
  yScale = Y_SCALE_FACTOR,
  isMobile = false,
  disabled = false,
  onDragStateChange,
  onPlacedInZone,
  onDragMove,
  onClearZone,
  onSpawnNext,
  onDestroy,
  isDockMenuMode = false,
}: DraggableSquareProps) {

  const {
    width: sqWidth,
    height: sqHeight,
    color: sqColor,
    label: sqLabel,
  } = item.typeConfig;

  const [wasPlaced, setWasPlaced] = useState(item.isPlaced);
  const [isDragging, setIsDragging] = useState(false);
  const [isDestroying, setIsDestroying] = useState(false);

  const translateX = useSharedValue(item.xPos);
  const translateY = useSharedValue(item.yPos);

  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);

  const startPosX = useSharedValue(item.xPos);
  const startPosY = useSharedValue(item.yPos);

  useEffect(() => {
    if (!isDragging && !isDestroying) {
      translateX.value = item.xPos;
      translateY.value = item.yPos;
      setWasPlaced(item.isPlaced);
    }
  }, [
    item.xPos,
    item.yPos,
    item.isPlaced,
    isDragging,
    isDestroying,
    translateX,
    translateY,
  ]);

  const handleDestroyNow = () => {
    setIsDestroying(true);
    setWasPlaced(false);
    onDestroy(item.id);
  };

  const resetPosition = () => {
    if (item.isPlaced || wasPlaced) {
      handleDestroyNow();
    } else {
      translateX.value = withSpring(defaultSpawnX);
      translateY.value = withSpring(defaultSpawnY);
    }
  };

  const panGesture = Gesture.Pan()
    .enabled(!isDestroying && !disabled)

    .onStart(() => {
      contextX.value = translateX.value;
      contextY.value = translateY.value;

      startPosX.value = translateX.value;
      startPosY.value = translateY.value;

      scheduleOnRN(() => setIsDragging(true));

      // Highlight allowed zones using the dragged item's colour
      if (onDragStateChange) {
        const activeIds =
          item.typeConfig.allowedZoneIds ?? zones.map((z) => z.id);

        scheduleOnRN(
          onDragStateChange,
          activeIds,
          item.typeConfig.color
        );
      }

      if (item.isPlaced) {
        scheduleOnRN(onClearZone, item.id);
      }
    })

    .onUpdate((event) => {
      const dx = isMobile
        ? event.translationY / zoom
        : event.translationX / zoom;

      const dy = isMobile
        ? -event.translationX / (zoom * yScale)
        : event.translationY / (zoom * yScale);

      const nextX = contextX.value + dx;
      const nextY = contextY.value + dy;

      translateX.value = nextX;
      translateY.value = nextY;

      if (onDragMove && (item.isPlaced || wasPlaced)) {
        scheduleOnRN(onDragMove, item.id, nextX, nextY);
      }
    })

    .onEnd(() => {
      scheduleOnRN(() => setIsDragging(false));

      const centerX = translateX.value + sqWidth / 2;
      const centerY = translateY.value + sqHeight / 2;

      let matchedRect: ZoneRect | null = null;

      for (const rect of zones) {
        const isInsideY =
          centerY >= rect.top &&
          centerY <= rect.top + rect.height;

        const isInsideX =
          centerX >= rect.left &&
          centerX <= rect.left + rect.width;

        if (isInsideY && isInsideX) {
          matchedRect = rect;
          break;
        }
      }

      if (matchedRect) {
        const resolved = resolveZoneDrop(
          translateX.value,
          translateY.value,
          sqWidth,
          sqHeight,
          matchedRect,
          allItems,
          item.id,
          item.typeConfig.allowedZoneIds
        );

        if (!resolved) {
          resetPosition();
          return;
        }

        if (!item.isPlaced) {
          scheduleOnRN(onSpawnNext);
        }

        scheduleOnRN(() => setWasPlaced(true));

        scheduleOnRN(
          onPlacedInZone,
          item.id,
          matchedRect.id,
          resolved.x,
          resolved.y
        );

        translateX.value = withSpring(resolved.x);
        translateY.value = withSpring(resolved.y);

      } else {
        const isInsideRedCanvasX =
          centerX >= 0 && centerX <= canvasWidth;

        const isInsideRedCanvasY =
          centerY >= 0 && centerY <= canvasHeight;

        if (
          wasPlaced &&
          isInsideRedCanvasX &&
          isInsideRedCanvasY
        ) {
          scheduleOnRN(
            onPlacedInZone,
            item.id,
            item.parentRectId!,
            startPosX.value,
            startPosY.value
          );

          translateX.value = withSpring(startPosX.value);
          translateY.value = withSpring(startPosY.value);

        } else {
          resetPosition();
        }
      }
    })

    .onFinalize(() => {
      scheduleOnRN(() => setIsDragging(false));

      // Clear zone highlighting when dragging finishes
      if (onDragStateChange) {
        scheduleOnRN(onDragStateChange, null);
      }
    });

  const rStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value * yScale },
      ...(isMobile ? [{ rotate: '-90deg' }] : []),
    ],
  }));

  const isCrossVisible =
    !isDockMenuMode &&
    !isDestroying &&
    (item.isPlaced || (wasPlaced && isDragging));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.square,
          {
            width: sqWidth,
            height: sqHeight * yScale,
            backgroundColor: sqColor,
            marginTop: 0,
            marginLeft: 0,
            overflow: 'visible',
            zIndex: isDragging || isDestroying ? 999 : 1,
          },
          rStyle,
        ]}
      >
        <Text style={styles.squareLabel}>{sqLabel}</Text>

        {isCrossVisible && (
          <TouchableOpacity
            style={styles.crossContainer}
            onPress={handleDestroyNow}
            activeOpacity={0.7}
          >
            <View style={styles.crossGraphicWrapper}>
              <Text style={styles.crossText}>×</Text>
            </View>
          </TouchableOpacity>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  square: {
    position: 'absolute',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },

  squareLabel: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },

  crossContainer: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    zIndex: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  crossGraphicWrapper: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'grey',
    opacity: 0.8,
    borderWidth: 1.5,
    borderColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 1,
    elevation: 2,
  },

  crossText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 13,
    textAlign: 'center',
    marginTop: -2,
  },
});