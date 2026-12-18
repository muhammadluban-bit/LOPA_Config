import React, { useRef } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CatalogCategory, ItemSubType, PlacedItem, ZoneRect } from '../types/lopa';

export interface GridViewportInfo {
  originX: number;
  originY: number;
  rulerHeight: number;
  zoom: number;
  isMobile: boolean;
  canvasHeight: number;
}

interface DockSpawnerItemProps {
  subType: ItemSubType;
  category: CatalogCategory;
  zones: ZoneRect[];
  allItems: PlacedItem[];
  getViewportInfo: () => GridViewportInfo;
  onDropInZone: (
    sub: ItemSubType,
    category: CatalogCategory,
    rectId: string,
    finalX: number,
    finalY: number
  ) => void;
}

export default function DockSpawnerItem({
  subType,
  category,
  zones,
  allItems,
  getViewportInfo,
  onDropInZone,
}: DockSpawnerItemProps) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isDragging = useSharedValue(false);

  const resolveDropOnJS = (absX: number, absY: number) => {
    const { originX, originY, rulerHeight, zoom, isMobile, canvasHeight } =
      getViewportInfo();

    // Map screen coordinates into unscaled horizontal aircraft space
    const localX = isMobile
      ? (absY - originY) / zoom
      : (absX - originX) / zoom;
    const localY = isMobile
      ? (originX + rulerHeight * zoom + canvasHeight * zoom - absX) / zoom
      : (absY - originY - rulerHeight * zoom) / zoom;

    const matchedRect = zones.find(
      (rect) =>
        localX >= rect.left &&
        localX <= rect.left + rect.width &&
        localY >= rect.top &&
        localY <= rect.top + rect.height
    );

    if (
      matchedRect &&
      subType.width <= matchedRect.width &&
      subType.height <= matchedRect.height
    ) {
      const isVertical = matchedRect.height > matchedRect.width;
      const neighbors = allItems.filter(
        (other) => other.parentRectId === matchedRect.id
      );
      const DIRECT_STACK_THRESHOLD = 5;

      if (!isVertical) {
        const minX = matchedRect.left + subType.width / 2;
        const maxX = matchedRect.left + matchedRect.width - subType.width / 2;
        let finalX = Math.max(minX, Math.min(localX, maxX));
        const finalY = matchedRect.top + matchedRect.height / 2;

        const sorted = [...neighbors].sort((a, b) => a.xPos - b.xPos);
        if (
          !sorted.some(
            (n) => Math.abs(finalX - n.xPos) <= DIRECT_STACK_THRESHOLD
          )
        ) {
          let hasCollision = true;
          let count = 0;
          while (hasCollision && count < 10) {
            hasCollision = false;
            for (const neighbor of sorted) {
              const minDist =
                (subType.width + neighbor.typeConfig.width) / 2;
              if (Math.abs(finalX - neighbor.xPos) < minDist) {
                hasCollision = true;
                finalX =
                  finalX >= neighbor.xPos
                    ? neighbor.xPos + minDist <= maxX
                      ? neighbor.xPos + minDist
                      : neighbor.xPos - minDist
                    : neighbor.xPos - minDist >= minX
                      ? neighbor.xPos - minDist
                      : neighbor.xPos + minDist;
                break;
              }
            }
            count++;
          }

          if (finalX >= minX && finalX <= maxX) {
            onDropInZone(subType, category, matchedRect.id, finalX, finalY);
          }
        }
      } else {
        const minY = matchedRect.top + subType.height / 2;
        const maxY = matchedRect.top + matchedRect.height - subType.height / 2;
        const finalX = matchedRect.left + matchedRect.width / 2;
        let finalY = Math.max(minY, Math.min(localY, maxY));

        const sorted = [...neighbors].sort((a, b) => a.yPos - b.yPos);
        if (
          !sorted.some(
            (n) => Math.abs(finalY - n.yPos) <= DIRECT_STACK_THRESHOLD
          )
        ) {
          let hasCollision = true;
          let count = 0;
          while (hasCollision && count < 10) {
            hasCollision = false;
            for (const neighbor of sorted) {
              const minDist =
                (subType.height + neighbor.typeConfig.height) / 2;
              if (Math.abs(finalY - neighbor.yPos) < minDist) {
                hasCollision = true;
                finalY =
                  finalY >= neighbor.yPos
                    ? neighbor.yPos + minDist <= maxY
                      ? neighbor.yPos + minDist
                      : neighbor.yPos - minDist
                    : neighbor.yPos - minDist >= minY
                      ? neighbor.yPos - minDist
                      : neighbor.yPos + minDist;
                break;
              }
            }
            count++;
          }

          if (finalY >= minY && finalY <= maxY) {
            onDropInZone(subType, category, matchedRect.id, finalX, finalY);
          }
        }
      }
    }

    // Reset dock tile instantly back into its slot in box2
    translateX.value = 0;
    translateY.value = 0;
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      isDragging.value = true;
    })
    .onUpdate((event) => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;
    })
    .onEnd((event) => {
      isDragging.value = false;
      scheduleOnRN(resolveDropOnJS, event.absoluteX, event.absoluteY);
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ],
    zIndex: isDragging.value ? 2000 : 1,
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.tile,
          {
            width: subType.width,
            height: subType.height,
            backgroundColor: category.color,
          },
          animatedStyle,
        ]}>
        <Text style={styles.label}>{subType.label}</Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  label: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
