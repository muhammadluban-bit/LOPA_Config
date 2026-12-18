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

interface DraggableSquareProps {
  item: PlacedItem;
  allItems: PlacedItem[];
  zones: ZoneRect[];
  canvasWidth: number;
  canvasHeight: number;
  defaultSpawnX: number;
  defaultSpawnY: number;
  zoom?: number;
  isMobile?: boolean;
  disabled?: boolean;
  onPlacedInZone: (
    squareId: string,
    rectId: string,
    finalX: number,
    finalY: number
  ) => void;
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
  isMobile = false,
  disabled = false,
  onPlacedInZone,
  onClearZone,
  onSpawnNext,
  onDestroy,
  isDockMenuMode = false,
}: DraggableSquareProps) {
  const { width: sqWidth, height: sqHeight, color: sqColor, label: sqLabel } =
    item.typeConfig;

  const [wasPlaced, setWasPlaced] = useState(item.isPlaced);
  const [isDragging, setIsDragging] = useState(false);
  const [isDestroying, setIsDestroying] = useState(false);

  const translateX = useSharedValue(item.xPos);
  const translateY = useSharedValue(item.yPos);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);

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

  const handleGlideHomeAndDestroy = () => {
    setIsDestroying(true);
    setWasPlaced(false);

    translateX.value = withSpring(defaultSpawnX);
    translateY.value = withSpring(defaultSpawnY, {}, (isFinished) => {
      if (isFinished) {
        scheduleOnRN(onDestroy, item.id);
      }
    });
  };

  const resetPosition = () => {
    if (item.isPlaced || wasPlaced) {
      handleGlideHomeAndDestroy();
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

      scheduleOnRN(() => setIsDragging(true));

      if (item.isPlaced) {
        scheduleOnRN(onClearZone, item.id);
      }
    })
    .onUpdate((event) => {
      const dx = isMobile
        ? event.translationY / zoom
        : event.translationX / zoom;
      const dy = isMobile
        ? -event.translationX / zoom
        : event.translationY / zoom;

      translateX.value = contextX.value + dx;
      translateY.value = contextY.value + dy;
    })
    .onEnd(() => {
      scheduleOnRN(() => setIsDragging(false));

      let matchedRect: ZoneRect | null = null;

      for (const rect of zones) {
        const isInsideY =
          translateY.value >= rect.top &&
          translateY.value <= rect.top + rect.height;

        const isInsideX =
          translateX.value >= rect.left &&
          translateX.value <= rect.left + rect.width;

        if (isInsideY && isInsideX) {
          matchedRect = rect;
          break;
        }
      }

      if (matchedRect) {
        const isVertical = matchedRect.height > matchedRect.width;

        if (sqWidth > matchedRect.width || sqHeight > matchedRect.height) {
          resetPosition();
          return;
        }

        let finalX = matchedRect.left + matchedRect.width / 2;
        let finalY = matchedRect.top + matchedRect.height / 2;

        const zoneNeighbors = allItems.filter(
          (other) => other.id !== item.id && other.parentRectId === matchedRect!.id
        );

        const DIRECT_STACK_THRESHOLD = 5;

        if (!isVertical) {
          const ENCLOSED_LEFT = matchedRect.left + sqWidth / 2;
          const ENCLOSED_RIGHT =
            matchedRect.left + matchedRect.width - sqWidth / 2;
          finalX = Math.max(
            ENCLOSED_LEFT,
            Math.min(translateX.value, ENCLOSED_RIGHT)
          );

          const sorted = [...zoneNeighbors].sort((a, b) => a.xPos - b.xPos);
          if (
            sorted.some((n) => Math.abs(finalX - n.xPos) <= DIRECT_STACK_THRESHOLD)
          ) {
            resetPosition();
            return;
          }

          let hasCollision = true;
          let safetyCounter = 0;
          while (hasCollision && safetyCounter < 10) {
            hasCollision = false;
            for (const neighbor of sorted) {
              const minClearDistance = (sqWidth + neighbor.typeConfig.width) / 2;
              if (Math.abs(finalX - neighbor.xPos) < minClearDistance) {
                hasCollision = true;
                if (finalX >= neighbor.xPos) {
                  finalX =
                    neighbor.xPos + minClearDistance <= ENCLOSED_RIGHT
                      ? neighbor.xPos + minClearDistance
                      : neighbor.xPos - minClearDistance;
                } else {
                  finalX =
                    neighbor.xPos - minClearDistance >= ENCLOSED_LEFT
                      ? neighbor.xPos - minClearDistance
                      : neighbor.xPos + minClearDistance;
                }
                break;
              }
            }
            safetyCounter++;
          }

          if (finalX < ENCLOSED_LEFT || finalX > ENCLOSED_RIGHT) {
            resetPosition();
            return;
          }
        } else {
          const ENCLOSED_TOP = matchedRect.top + sqHeight / 2;
          const ENCLOSED_BOTTOM =
            matchedRect.top + matchedRect.height - sqHeight / 2;
          finalY = Math.max(
            ENCLOSED_TOP,
            Math.min(translateY.value, ENCLOSED_BOTTOM)
          );

          const sorted = [...zoneNeighbors].sort((a, b) => a.yPos - b.yPos);
          if (
            sorted.some((n) => Math.abs(finalY - n.yPos) <= DIRECT_STACK_THRESHOLD)
          ) {
            resetPosition();
            return;
          }

          let hasCollision = true;
          let safetyCounter = 0;
          while (hasCollision && safetyCounter < 10) {
            hasCollision = false;
            for (const neighbor of sorted) {
              const minClearDistance =
                (sqHeight + neighbor.typeConfig.height) / 2;
              if (Math.abs(finalY - neighbor.yPos) < minClearDistance) {
                hasCollision = true;
                if (finalY >= neighbor.yPos) {
                  finalY =
                    neighbor.yPos + minClearDistance <= ENCLOSED_BOTTOM
                      ? neighbor.yPos + minClearDistance
                      : neighbor.yPos - minClearDistance;
                } else {
                  finalY =
                    neighbor.yPos - minClearDistance >= ENCLOSED_TOP
                      ? neighbor.yPos - minClearDistance
                      : neighbor.yPos + minClearDistance;
                }
                break;
              }
            }
            safetyCounter++;
          }

          if (finalY < ENCLOSED_TOP || finalY > ENCLOSED_BOTTOM) {
            resetPosition();
            return;
          }
        }

        if (!item.isPlaced) {
          scheduleOnRN(onSpawnNext);
        }

        scheduleOnRN(() => setWasPlaced(true));
        scheduleOnRN(onPlacedInZone, item.id, matchedRect.id, finalX, finalY);
        translateX.value = withSpring(finalX);
        translateY.value = withSpring(finalY);
      } else {
        const isInsideRedCanvasX =
          translateX.value >= 0 && translateX.value <= canvasWidth;
        const isInsideRedCanvasY =
          translateY.value >= 0 && translateY.value <= canvasHeight;

        if (wasPlaced && isInsideRedCanvasX && isInsideRedCanvasY) {
          scheduleOnRN(
            onPlacedInZone,
            item.id,
            item.parentRectId!,
            item.xPos,
            item.yPos
          );
          translateX.value = withSpring(item.xPos);
          translateY.value = withSpring(item.yPos);
        } else {
          resetPosition();
        }
      }
    });

  const rStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      // Keep text upright when the parent overlay rotates 90° on mobile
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
            height: sqHeight,
            backgroundColor: sqColor,
            marginTop: -sqHeight / 2,
            marginLeft: -sqWidth / 2,
            overflow: 'visible',
            zIndex: isDragging || isDestroying ? 999 : 1,
          },
          rStyle,
        ]}>
        <Text style={styles.squareLabel}>{sqLabel}</Text>

        {isCrossVisible && (
          <TouchableOpacity
            style={styles.crossContainer}
            onPress={handleGlideHomeAndDestroy}
            activeOpacity={0.7}>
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