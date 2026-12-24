import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  CatalogCategory,
  ItemSubType,
  PlacedItem,
  ZoneRect,
} from '../types/lopa';

import {
  resolveZoneDrop,
  Y_SCALE_FACTOR,
} from '../utils/layoutMath';

export interface GridViewportInfo {
  originX: number;
  originY: number;
  rulerHeight: number;
  zoom: number;
  isMobile: boolean;
  canvasHeight: number;
  yScale?: number;
}

interface DockSpawnerItemProps {
  subType: ItemSubType;
  category: CatalogCategory;
  zones: ZoneRect[];
  allItems: PlacedItem[];

  getViewportInfo: () => GridViewportInfo;

  onDragStateChange?: (
    allowedZoneIds: string[] | null,
    color?: string
  ) => void;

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
  onDragStateChange,
  onDropInZone,
}: DockSpawnerItemProps) {

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isDragging = useSharedValue(false);

  const resolveDropOnJS = (absX: number, absY: number) => {
    const {
      originX,
      originY,
      rulerHeight,
      zoom,
      isMobile,
      canvasHeight,
      yScale = Y_SCALE_FACTOR,
    } = getViewportInfo();

    const localX = isMobile
      ? (absY - originY) / zoom
      : (absX - originX) / zoom;

    const localY = isMobile
      ? (
          originX +
          rulerHeight * zoom +
          canvasHeight * zoom -
          absX
        ) / (zoom * yScale)
      : (
          absY -
          originY -
          rulerHeight * zoom
        ) / (zoom * yScale);

    const dropLeft = localX - subType.width / 2;
    const dropTop = localY - subType.height / 2;

    const matchedRect = zones.find(
      (rect) =>
        localX >= rect.left &&
        localX <= rect.left + rect.width &&
        localY >= rect.top &&
        localY <= rect.top + rect.height
    );

    if (matchedRect) {
      const resolved = resolveZoneDrop(
        dropLeft,
        dropTop,
        subType.width,
        subType.height,
        matchedRect,
        allItems,
        undefined,
        subType.allowedZoneIds
      );

      if (resolved) {
        onDropInZone(
          subType,
          category,
          matchedRect.id,
          resolved.x,
          resolved.y
        );
      }
    }

    translateX.value = 0;
    translateY.value = 0;
  };

  const panGesture = Gesture.Pan()

    .onStart(() => {
      isDragging.value = true;

      // Highlight zones using the dock item's category colour
      if (onDragStateChange) {
        const activeIds =
          subType.allowedZoneIds ?? zones.map((z) => z.id);

        scheduleOnRN(
          onDragStateChange,
          activeIds,
          category.color
        );
      }
    })

    .onUpdate((event) => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;
    })

    .onEnd((event) => {
      isDragging.value = false;

      scheduleOnRN(
        resolveDropOnJS,
        event.absoluteX,
        event.absoluteY
      );

      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
    })

    .onFinalize(() => {
      isDragging.value = false;

      // Remove highlighting when dragging finishes
      if (onDragStateChange) {
        scheduleOnRN(onDragStateChange, null);
      }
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
        ]}
      >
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