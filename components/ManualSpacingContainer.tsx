import React, { useState, useEffect, useImperativeHandle, forwardRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Platform } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { PlacedItem, SeatGridState, ZoneRect } from '../types/lopa';
import { Inch, resolveZoneDrop, toVisualY, Y_SCALE_FACTOR } from '../utils/layoutMath';

// ==========================================
// 0. LOPA SCALE CONSTANTS (ALL IN PIXELS VIA Inch())
// ==========================================
export const PX_PER_INCH = Inch(1);             // 2px per inch
const GRID_SIZE = Inch(1);                      // 1-inch STA snap grid (2px)
export const SEAT_WIDTH = Inch(18);             // 18" physical seat depth = 36px
export const SEAT_HEIGHT = toVisualY(Inch(18)); // 18" seat pan width = 36px
const ROW_GAP = 2;
const ROW_STEP = SEAT_HEIGHT + ROW_GAP;
export const DEFAULT_PITCH = Inch(28);          // Standard 28" economy pitch = 56px
const HEADER_HEIGHT = 30;
const INDICATOR_HEIGHT = 20;
const PADDING_SIZE = 1;                         // 1px edge-to-seat tolerance
const BORDER_WIDTH = 1;
const EXTRA_TOP_HEIGHT = HEADER_HEIGHT + PADDING_SIZE + INDICATOR_HEIGHT;

type ResizeEdge = 'left' | 'right' | 'top' | 'bottom' | null;

export function getVisualGap(pitchPx: number) {
  'worklet';
  return Math.max(0, pitchPx - SEAT_WIDTH);
}

export function computeExactBoxWidth(
  colCount: number,
  pitchesPxMap: Record<number, number>,
  fallbackPitchPx: number
) {
  'worklet';
  let innerWidth = 0;
  for (let i = 0; i < colCount; i++) {
    if (i > 0) {
      const pitchPx = pitchesPxMap[i] ?? fallbackPitchPx;
      innerWidth += getVisualGap(pitchPx);
    }
    innerWidth += SEAT_WIDTH;
  }
  return innerWidth + PADDING_SIZE * 2 + BORDER_WIDTH * 2;
}

export function computeExactBoxHeight(rowCount: number) {
  'worklet';
  return (
    rowCount * SEAT_HEIGHT +
    Math.max(0, rowCount - 1) * ROW_GAP +
    PADDING_SIZE * 2 +
    BORDER_WIDTH * 2
  );
}

export function getColumnCountForWidth(
  boxWidth: number,
  pitchesPxMap: Record<number, number>,
  fallbackPitchPx: number
) {
  'worklet';
  const availableWidth = boxWidth - PADDING_SIZE * 2 - BORDER_WIDTH * 2;
  let accumulatedWidth = 0;
  let colsCount = 0;
  while (true) {
    const gapBefore =
      colsCount === 0 ? 0 : getVisualGap(pitchesPxMap[colsCount] ?? fallbackPitchPx);
    if (accumulatedWidth + gapBefore + SEAT_WIDTH <= availableWidth + 0.5) {
      accumulatedWidth += gapBefore + SEAT_WIDTH;
      colsCount++;
    } else {
      break;
    }
  }
  return Math.max(1, colsCount);
}

export function getRowCountForHeight(boxHeight: number) {
  'worklet';
  const availableHeight = boxHeight - PADDING_SIZE * 2 - BORDER_WIDTH * 2;
  const rows = Math.floor((availableHeight + ROW_GAP + 0.5) / ROW_STEP);
  return Math.max(1, rows);
}

function EconomySeatIcon() {
  const backrestW = Math.max(5, Math.round(SEAT_WIDTH * 0.22));
  const seatPanW = Math.max(8, SEAT_WIDTH - backrestW);
  const armrestW = Math.max(8, SEAT_WIDTH - backrestW + 2);

  return (
    <View style={[seatStyles.wrapper, { width: SEAT_WIDTH, height: SEAT_HEIGHT }]}>
      <View style={[seatStyles.armrest, seatStyles.armrestTop, { width: armrestW }]} />
      <View style={[seatStyles.armrest, seatStyles.armrestBottom, { width: armrestW }]} />
      <View
        style={[
          seatStyles.seatPan,
          { width: seatPanW, height: SEAT_HEIGHT, marginRight: backrestW },
        ]}
      />
      <View
        style={[
          seatStyles.backrest,
          { width: backrestW, height: SEAT_HEIGHT },
        ]}
      />
    </View>
  );
}

const seatStyles = StyleSheet.create({
  wrapper: { justifyContent: 'center', alignItems: 'center', position: 'relative' },
  seatPan: {
    backgroundColor: '#4c93e4',
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderWidth: 1.5,
    borderColor: '#2563eb',
  },
  backrest: {
    position: 'absolute',
    right: 0,
    backgroundColor: '#325ac5',
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    borderWidth: 1.5,
    borderColor: '#1b4dd4',
  },
  armrest: {
    position: 'absolute',
    left: 2,
    height: 4,
    backgroundColor: '#76787a',
    borderRadius: 2,
    zIndex: 2,
  },
  armrestTop: { top: 0 },
  armrestBottom: { bottom: 0 },
});

export interface ManualSpacingContainerHandle {
  applyPitchInches: (pitchIn: number) => void;
  deleteSelectedColumns: () => void;
  clearSelection: () => void;
}

export interface ManualSpacingContainerProps {
  item: PlacedItem;
  allItems: PlacedItem[];
  zones: ZoneRect[];
  canvasWidth: number;
  canvasHeight: number;
  zoom?: number;
  yScale?: number;
  isMobile?: boolean;
  disabled?: boolean;
  onDragStateChange?: (allowedZoneIds: string[] | null, color?: string) => void;
  onPlacedInZone: (squareId: string, rectId: string, finalX: number, finalY: number) => void;
  onDragMove?: (squareId: string, x: number, y: number) => void;
  onClearZone: (squareId: string) => void;
  onDestroy: (squareId: string) => void;
  onDimensionsChange?: (
    squareId: string,
    nextX: number,
    nextY: number,
    nextWidth: number,
    nextHeight: number,
    seatGridState: SeatGridState
  ) => void;
  onSelectionChange?: (
    squareId: string,
    selectedCols: number[],
    customColumnPitchesPx: Record<number, number>
  ) => void;
}

export const ManualSpacingContainer = forwardRef<
  ManualSpacingContainerHandle,
  ManualSpacingContainerProps
>(function ManualSpacingContainer(
  {
    item,
    allItems,
    zones,
    canvasWidth,
    canvasHeight,
    zoom = 1,
    yScale = Y_SCALE_FACTOR,
    isMobile = false,
    disabled = false,
    onDragStateChange,
    onPlacedInZone,
    onDragMove,
    onClearZone,
    onDestroy,
    onDimensionsChange,
    onSelectionChange,
  },
  ref
) {
  const initialCols =
    item.seatGridState?.cols ?? getColumnCountForWidth(item.typeConfig.width, {}, DEFAULT_PITCH);
  const initialRows =
    item.seatGridState?.rows ?? getRowCountForHeight(item.typeConfig.height);
  const initialPitches = item.seatGridState?.customColumnPitchesPx ?? {};
  const initialSlots = item.seatGridState?.toggledSlots ?? {};
  const startingWidth = computeExactBoxWidth(initialCols, initialPitches, DEFAULT_PITCH);
  const startingHeight = computeExactBoxHeight(initialRows);

  // Pivot is strictly the top-left corner of the compact seat container
  const translateX = useSharedValue(item.xPos);
  const translateY = useSharedValue(item.yPos);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);
  const startPosX = useSharedValue(item.xPos);
  const startPosY = useSharedValue(item.yPos);

  const width = useSharedValue(startingWidth);
  const contextW = useSharedValue(0);
  const contextRows = useSharedValue(initialRows);

  const [currentWidth, setCurrentWidth] = useState(startingWidth);
  const [rowCount, setRowCount] = useState(initialRows);
  const [toggledSlots, setToggledSlots] = useState<Record<string, boolean>>(initialSlots);
  const [customColumnPitchesPx, setCustomColumnPitchesPx] = useState<Record<number, number>>(initialPitches);
  const [selectedCols, setSelectedCols] = useState<number[]>([]);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isDestroying, setIsDestroying] = useState(false);
  const [activeResizeEdge, setActiveResizeEdge] = useState<ResizeEdge>(null);
  const [hoveredEdge, setHoveredEdge] = useState<ResizeEdge>(null);

  // Sync initial compact dimensions back to parent state on first mount if needed
  useEffect(() => {
    if (
      !item.seatGridState ||
      Math.abs(item.typeConfig.width - startingWidth) > 0.5 ||
      Math.abs(item.typeConfig.height - startingHeight) > 0.5
    ) {
      onDimensionsChange?.(item.id, item.xPos, item.yPos, startingWidth, startingHeight, {
        cols: initialCols,
        rows: initialRows,
        customColumnPitchesPx: initialPitches,
        toggledSlots: initialSlots,
      });
    }
  }, []);

  // Sync external position changes (e.g., from resolveZoneDrop)
  useEffect(() => {
    if (!isDragging && !isDestroying && activeResizeEdge === null) {
      translateX.value = item.xPos;
      translateY.value = item.yPos;
    }
  }, [item.xPos, item.yPos, isDragging, isDestroying, activeResizeEdge, translateX, translateY]);

  useAnimatedReaction(
    () => width.value,
    (latestWidth, previousWidth) => {
      if (latestWidth !== previousWidth) {
        scheduleOnRN(setCurrentWidth, latestWidth);
      }
    }
  );

  const totalCols = getColumnCountForWidth(currentWidth, customColumnPitchesPx, DEFAULT_PITCH);
  const exactHeight = computeExactBoxHeight(rowCount);

  useEffect(() => {
    onSelectionChange?.(item.id, selectedCols, customColumnPitchesPx);
  }, [item.id, selectedCols, customColumnPitchesPx, onSelectionChange]);

  const notifyParentBounds = (
    nextX: number,
    nextY: number,
    nextW: number,
    nextR: number,
    nextPitches: Record<number, number>,
    nextSlots: Record<string, boolean>
  ) => {
    const nextCols = getColumnCountForWidth(nextW, nextPitches, DEFAULT_PITCH);
    const nextH = computeExactBoxHeight(nextR);
    onDimensionsChange?.(item.id, nextX, nextY, nextW, nextH, {
      cols: nextCols,
      rows: nextR,
      customColumnPitchesPx: nextPitches,
      toggledSlots: nextSlots,
    });
  };

  const handleDestroyNow = () => {
    setIsDestroying(true);
    setSelectedCols([]);
    onDestroy(item.id);
  };

  const snapToGrid = (val: number) => {
    'worklet';
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  };

  // 1. Whole-block drag via top blue header (matches DraggableSquare zone drop logic)
  const dragGesture = Gesture.Pan()
    .enabled(!isDestroying && !disabled)
    .onStart(() => {
      contextX.value = translateX.value;
      contextY.value = translateY.value;
      startPosX.value = translateX.value;
      startPosY.value = translateY.value;

      scheduleOnRN(setIsDragging, true);

      if (onDragStateChange) {
        const activeIds = item.typeConfig.allowedZoneIds ?? zones.map((z) => z.id);
        scheduleOnRN(onDragStateChange, activeIds, item.typeConfig.color);
      }

      if (item.isPlaced) {
        scheduleOnRN(onClearZone, item.id);
      }
    })
    .onUpdate((event) => {
      const dx = isMobile ? event.translationY / zoom : event.translationX / zoom;
      const dy = isMobile
        ? -event.translationX / (zoom * yScale)
        : event.translationY / (zoom * yScale);

      const nextX = contextX.value + dx;
      const nextY = contextY.value + dy;

      translateX.value = nextX;
      translateY.value = nextY;

      if (onDragMove && item.isPlaced) {
        scheduleOnRN(onDragMove, item.id, nextX, nextY);
      }
    })
    .onEnd(() => {
      scheduleOnRN(setIsDragging, false);

      const currentBoxW = width.value;
      const currentBoxH = computeExactBoxHeight(rowCount);
      const centerX = translateX.value + currentBoxW / 2;
      const centerY = translateY.value + currentBoxH / 2;

      let matchedRect: ZoneRect | null = null;
      for (const rect of zones) {
        const isInsideY = centerY >= rect.top && centerY <= rect.top + rect.height;
        const isInsideX = centerX >= rect.left && centerX <= rect.left + rect.width;
        if (isInsideY && isInsideX) {
          matchedRect = rect;
          break;
        }
      }

      if (matchedRect) {
        const resolved = resolveZoneDrop(
          snapToGrid(translateX.value),
          snapToGrid(translateY.value),
          currentBoxW,
          currentBoxH,
          matchedRect,
          allItems,
          item.id,
          item.typeConfig.allowedZoneIds
        );

        if (!resolved) {
          scheduleOnRN(handleDestroyNow);
          return;
        }

        scheduleOnRN(onPlacedInZone, item.id, matchedRect.id, resolved.x, resolved.y);
        translateX.value = withSpring(resolved.x);
        translateY.value = withSpring(resolved.y);
      } else {
        const isInsideCanvasX = centerX >= 0 && centerX <= canvasWidth;
        const isInsideCanvasY = centerY >= 0 && centerY <= canvasHeight;

        if (item.isPlaced && item.parentRectId && isInsideCanvasX && isInsideCanvasY) {
          scheduleOnRN(
            onPlacedInZone,
            item.id,
            item.parentRectId,
            startPosX.value,
            startPosY.value
          );
          translateX.value = withSpring(startPosX.value);
          translateY.value = withSpring(startPosY.value);
        } else {
          scheduleOnRN(handleDestroyNow);
        }
      }
    })
    .onFinalize(() => {
      scheduleOnRN(setIsDragging, false);
      if (onDragStateChange) {
        scheduleOnRN(onDragStateChange, null);
      }
    });

  // 2. Right Edge Resize (anchors top-left pivot)
  const resizeRightGesture = Gesture.Pan()
    .enabled(!isDestroying && !disabled)
    .onStart(() => {
      contextW.value = width.value;
      scheduleOnRN(setActiveResizeEdge, 'right');
    })
    .onUpdate((event) => {
      const dx = isMobile ? event.translationY / zoom : event.translationX / zoom;
      const minW = SEAT_WIDTH + PADDING_SIZE * 2 + BORDER_WIDTH * 2;
      const parentZone = zones.find((z) => z.id === item.parentRectId);
      const maxW = parentZone ? parentZone.left + parentZone.width - translateX.value : Infinity;
      width.value = Math.max(minW, Math.min(maxW, contextW.value + dx));
    })
    .onEnd(() => {
      const colsAtRelease = getColumnCountForWidth(width.value, customColumnPitchesPx, DEFAULT_PITCH);
      const tightWidth = computeExactBoxWidth(colsAtRelease, customColumnPitchesPx, DEFAULT_PITCH);
      width.value = tightWidth;
      scheduleOnRN(setActiveResizeEdge, null);
      scheduleOnRN(
        notifyParentBounds,
        translateX.value,
        translateY.value,
        tightWidth,
        rowCount,
        customColumnPitchesPx,
        toggledSlots
      );
    });

  // 3. Left Edge Resize (anchors right edge, shifts top-left pivot X)
  const resizeLeftGesture = Gesture.Pan()
    .enabled(!isDestroying && !disabled)
    .onStart(() => {
      contextW.value = width.value;
      contextX.value = translateX.value;
      scheduleOnRN(setActiveResizeEdge, 'left');
    })
    .onUpdate((event) => {
      const dx = isMobile ? event.translationY / zoom : event.translationX / zoom;
      const minW = SEAT_WIDTH + PADDING_SIZE * 2 + BORDER_WIDTH * 2;
      const rightEdge = contextX.value + contextW.value;
      const parentZone = zones.find((z) => z.id === item.parentRectId);
      const minX = parentZone ? parentZone.left : -Infinity;
      const maxW = rightEdge - minX;
      const nextWidth = Math.max(minW, Math.min(maxW, contextW.value - dx));
      width.value = nextWidth;
      translateX.value = rightEdge - nextWidth;
    })
    .onEnd(() => {
      const rightEdge = contextX.value + contextW.value;
      const colsAtRelease = getColumnCountForWidth(width.value, customColumnPitchesPx, DEFAULT_PITCH);
      const tightWidth = computeExactBoxWidth(colsAtRelease, customColumnPitchesPx, DEFAULT_PITCH);
      const nextX = rightEdge - tightWidth;
      width.value = tightWidth;
      translateX.value = nextX;
      scheduleOnRN(setActiveResizeEdge, null);
      scheduleOnRN(
        notifyParentBounds,
        nextX,
        translateY.value,
        tightWidth,
        rowCount,
        customColumnPitchesPx,
        toggledSlots
      );
    });

  // 4. Bottom Edge Resize (adds/removes seat rows downward)
  const resizeBottomGesture = Gesture.Pan()
    .enabled(!isDestroying && !disabled)
    .onStart(() => {
      contextRows.value = rowCount;
      scheduleOnRN(setActiveResizeEdge, 'bottom');
    })
    .onUpdate((event) => {
      const dy = isMobile
        ? -event.translationX / (zoom * yScale)
        : event.translationY / (zoom * yScale);
      const deltaRows = Math.round(dy / ROW_STEP);
      const parentZone = zones.find((z) => z.id === item.parentRectId);
      const maxRows = parentZone
        ? getRowCountForHeight(parentZone.top + parentZone.height - translateY.value)
        : 20;
      const nextRows = Math.max(1, Math.min(maxRows, contextRows.value + deltaRows));
      scheduleOnRN(setRowCount, nextRows);
    })
    .onEnd(() => {
    scheduleOnRN(setActiveResizeEdge, null);
    const parentZone = zones.find((z) => z.id === item.parentRectId);
    const nextH = computeExactBoxHeight(rowCount);
    let finalY = translateY.value;

    if (parentZone && parentZone.height - nextH < ROW_STEP) {
      finalY = parentZone.top + (parentZone.height - nextH) / 2;
      translateY.value = finalY;
    }

    scheduleOnRN(
      notifyParentBounds,
      translateX.value,
      finalY,
      width.value,
      rowCount,
      customColumnPitchesPx,
      toggledSlots
    );
  });

  // 5. Top Edge Resize (adds/removes seat rows upward while anchoring bottom edge)
  const resizeTopGesture = Gesture.Pan()
    .enabled(!isDestroying && !disabled)
    .onStart(() => {
      contextRows.value = rowCount;
      contextY.value = translateY.value;
      scheduleOnRN(setActiveResizeEdge, 'top');
    })
    .onUpdate((event) => {
      const dy = isMobile
        ? -event.translationX / (zoom * yScale)
        : event.translationY / (zoom * yScale);
      const deltaRows = Math.round(-dy / ROW_STEP);
      const parentZone = zones.find((z) => z.id === item.parentRectId);
      const bottomEdge = contextY.value + computeExactBoxHeight(contextRows.value);
      const maxRows = parentZone
        ? getRowCountForHeight(bottomEdge - parentZone.top)
        : 20;
      const nextRows = Math.max(1, Math.min(maxRows, contextRows.value + deltaRows));
      const actualAddedRows = nextRows - contextRows.value;
      translateY.value = contextY.value - actualAddedRows * ROW_STEP;
      scheduleOnRN(setRowCount, nextRows);
    })
    .onEnd(() => {
        scheduleOnRN(setActiveResizeEdge, null);
        const parentZone = zones.find((z) => z.id === item.parentRectId);
        const nextH = computeExactBoxHeight(rowCount);
        let finalY = translateY.value;

        if (parentZone && parentZone.height - nextH < ROW_STEP) {
        finalY = parentZone.top + (parentZone.height - nextH) / 2;
        translateY.value = finalY;
        }

        scheduleOnRN(
        notifyParentBounds,
        translateX.value,
        finalY,
        width.value,
        rowCount,
        customColumnPitchesPx,
        toggledSlots
        );
    });

  const isColumnFullyDeleted = (colIdx: number, slotsMap: Record<string, boolean>) => {
    for (let rIdx = 0; rIdx < rowCount; rIdx++) {
      if (!slotsMap[`${rIdx}-${colIdx}`]) return false;
    }
    return true;
  };

  useImperativeHandle(ref, () => ({
    applyPitchInches: (pitchIn: number) => {
      const minPitchIn = SEAT_WIDTH / PX_PER_INCH;
      const numericPitchPx = Math.max(SEAT_WIDTH, Inch(Math.max(minPitchIn, pitchIn)));

      const updatedPitches: Record<number, number> = { ...customColumnPitchesPx };
      selectedCols.forEach((idx) => {
        updatedPitches[idx] = numericPitchPx;
      });

      let deletedVisibleCols = 0;
      for (let i = 0; i < totalCols; i++) {
        if (isColumnFullyDeleted(i, toggledSlots)) {
          deletedVisibleCols++;
        }
      }

      const maxStoredCol = Math.max(
        totalCols - 1,
        ...Object.keys(updatedPitches).map(Number),
        ...Object.keys(toggledSlots).map((key) => Number(key.split('-')[1]))
      );

      const compactedPitches: Record<number, number> = {};
      const compactedSlots: Record<string, boolean> = {};
      let newColIdx = 0;

      for (let oldColIdx = 0; oldColIdx <= maxStoredCol; oldColIdx++) {
        if (isColumnFullyDeleted(oldColIdx, toggledSlots)) continue;
        if (updatedPitches[oldColIdx] !== undefined) {
          compactedPitches[newColIdx] = updatedPitches[oldColIdx];
        }
        for (let rIdx = 0; rIdx < rowCount; rIdx++) {
          if (toggledSlots[`${rIdx}-${oldColIdx}`]) {
            compactedSlots[`${rIdx}-${newColIdx}`] = true;
          }
        }
        newColIdx++;
      }

      const targetCols = Math.max(1, totalCols - deletedVisibleCols);
      const exactNewWidth = computeExactBoxWidth(targetCols, compactedPitches, DEFAULT_PITCH);

      setCustomColumnPitchesPx(compactedPitches);
      setToggledSlots(compactedSlots);
      setCurrentWidth(exactNewWidth);
      width.value = exactNewWidth;
      setSelectedCols([]);
      notifyParentBounds(
        translateX.value,
        translateY.value,
        exactNewWidth,
        rowCount,
        compactedPitches,
        compactedSlots
      );
    },
    deleteSelectedColumns: () => {
      const updated = { ...toggledSlots };
      for (let rIdx = 0; rIdx < rowCount; rIdx++) {
        selectedCols.forEach((cIdx) => {
          updated[`${rIdx}-${cIdx}`] = true;
        });
      }
      setToggledSlots(updated);
      setSelectedCols([]);
      notifyParentBounds(
        translateX.value,
        translateY.value,
        width.value,
        rowCount,
        customColumnPitchesPx,
        updated
      );
    },
    clearSelection: () => {
      setSelectedCols([]);
    },
  }));

  const rStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value * yScale },
      ...(isMobile ? [{ rotate: '-90deg' }] : []),
    ],
  }));

  const showControls =
    !disabled &&
    !isDestroying &&
    (isHovered || isDragging || activeResizeEdge !== null || selectedCols.length > 0);

  const handleColumnIndicatorPress = (colIdx: number) => {
    setSelectedCols((prev) =>
      prev.includes(colIdx) ? prev.filter((idx) => idx !== colIdx) : [...prev, colIdx].sort((a, b) => a - b)
    );
  };

  return (
    <Animated.View
      style={[
        containerStyles.boxContainer,
        {
          width: currentWidth,
          height: exactHeight * yScale,
          zIndex: isDragging || isDestroying ? 999 : isHovered ? 50 : 2,
        },
        showControls && containerStyles.boxContainerExpanded,
        rStyle,
      ]}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
    >
      {/* Upward-expanding header + column indicator strip (excluded from box pivot & bounds) */}
      {showControls && (
        <View style={containerStyles.topExtension}>
          <View style={containerStyles.headerRow}>
            <GestureDetector gesture={dragGesture}>
              <View style={[containerStyles.dragHeader, isDragging && { cursor: 'grabbing' as any }]}>
                <Text style={containerStyles.headerText} numberOfLines={1}>
                  Hold to Drag (Tap headers to select multiple)
                </Text>
              </View>
            </GestureDetector>

            {/* Top-Right Cross Button (as marked in red on your second screenshot) */}
            <TouchableOpacity
              style={containerStyles.crossContainer}
              onPress={handleDestroyNow}
              activeOpacity={0.7}
            >
              <View style={containerStyles.crossGraphicWrapper}>
                <Text style={containerStyles.crossText}>×</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Top Edge Resize Handle */}
          <GestureDetector gesture={resizeTopGesture}>
            <View
              style={containerStyles.resizeHitTop}
              onPointerEnter={() => setHoveredEdge('top')}
              onPointerLeave={() => setHoveredEdge(null)}
            >
              <View
                style={[
                  containerStyles.resizeHandleBarHorizontal,
                  (hoveredEdge === 'top' || activeResizeEdge === 'top') &&
                    containerStyles.resizeHandleBarHorizontalActive,
                ]}
              />
            </View>
          </GestureDetector>

          <View style={containerStyles.indicatorRow}>
            {Array.from({ length: totalCols }).map((_, cIdx) => {
              const isSelected = selectedCols.includes(cIdx);
              const leftMargin =
                cIdx === 0 ? 0 : getVisualGap(customColumnPitchesPx[cIdx] ?? DEFAULT_PITCH);
              return (
                <TouchableOpacity
                  key={`sel-${cIdx}`}
                  style={[
                    containerStyles.colIndicator,
                    { marginLeft: leftMargin },
                    isSelected && containerStyles.colIndicatorSelected,
                  ]}
                  onPress={() => handleColumnIndicatorPress(cIdx)}
                >
                  <Text
                    style={[
                      containerStyles.indicatorText,
                      isSelected && containerStyles.indicatorTextSelected,
                    ]}
                  >
                    C{cIdx + 1}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Compact LOPA Seat Grid (defines pivot, width, and height) */}
      <View style={containerStyles.contentGrid}>
        {Array.from({ length: rowCount }).map((_, rIdx) => (
          <View key={`row-${rIdx}`} style={containerStyles.rowWrapper}>
            {Array.from({ length: totalCols }).map((_, cIdx) => {
              const key = `${rIdx}-${cIdx}`;
              const isDeleted = toggledSlots[key];
              const leftMargin =
                cIdx === 0 ? 0 : getVisualGap(customColumnPitchesPx[cIdx] ?? DEFAULT_PITCH);
              return (
                <TouchableOpacity
                  key={key}
                  activeOpacity={0.7}
                  style={[
                    containerStyles.assetSlot,
                    { marginLeft: leftMargin },
                    isDeleted && containerStyles.assetSlotEmpty,
                  ]}
                  onPress={() => {
                    const nextSlots = { ...toggledSlots, [key]: !toggledSlots[key] };
                    setToggledSlots(nextSlots);
                    notifyParentBounds(
                      translateX.value,
                      translateY.value,
                      width.value,
                      rowCount,
                      customColumnPitchesPx,
                      nextSlots
                    );
                  }}
                >
                  {isDeleted ? <Text style={containerStyles.addText}>+</Text> : <EconomySeatIcon />}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Left, Right & Bottom Resize Handles */}
      {showControls && (
        <>
          <GestureDetector gesture={resizeLeftGesture}>
            <View
              style={containerStyles.resizeHitLeft}
              onPointerEnter={() => setHoveredEdge('left')}
              onPointerLeave={() => setHoveredEdge(null)}
            >
              <View
                style={[
                  containerStyles.resizeHandleBarVertical,
                  (hoveredEdge === 'left' || activeResizeEdge === 'left') &&
                    containerStyles.resizeHandleBarVerticalActive,
                ]}
              />
            </View>
          </GestureDetector>

          <GestureDetector gesture={resizeRightGesture}>
            <View
              style={containerStyles.resizeHitRight}
              onPointerEnter={() => setHoveredEdge('right')}
              onPointerLeave={() => setHoveredEdge(null)}
            >
              <View
                style={[
                  containerStyles.resizeHandleBarVertical,
                  (hoveredEdge === 'right' || activeResizeEdge === 'right') &&
                    containerStyles.resizeHandleBarVerticalActive,
                ]}
              />
            </View>
          </GestureDetector>

          <GestureDetector gesture={resizeBottomGesture}>
            <View
              style={containerStyles.resizeHitBottom}
              onPointerEnter={() => setHoveredEdge('bottom')}
              onPointerLeave={() => setHoveredEdge(null)}
            >
              <View
                style={[
                  containerStyles.resizeHandleBarHorizontal,
                  (hoveredEdge === 'bottom' || activeResizeEdge === 'bottom') &&
                    containerStyles.resizeHandleBarHorizontalActive,
                ]}
              />
            </View>
          </GestureDetector>
        </>
      )}
    </Animated.View>
  );
});

const containerStyles = StyleSheet.create({
  boxContainer: {
    position: 'absolute',
    marginTop: 0,
    marginLeft: 0,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: BORDER_WIDTH,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  boxContainerExpanded: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 0,
  },
  topExtension: {
    position: 'absolute',
    top: -EXTRA_TOP_HEIGHT,
    left: -BORDER_WIDTH,
    right: -BORDER_WIDTH,
    height: EXTRA_TOP_HEIGHT,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: BORDER_WIDTH,
    borderBottomWidth: 0,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  headerRow: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366f1',
  },
  dragHeader: {
    flex: 1,
    height: HEADER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 22,
    ...Platform.select({ web: { cursor: 'grab' as any } }),
  },
  headerText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  crossContainer: {
    width: 24,
    height: 24,
    marginRight: 3,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  crossGraphicWrapper: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'grey',
    opacity: 0.85,
    borderWidth: 1.5,
    borderColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  crossText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 13,
    textAlign: 'center',
    marginTop: -2,
  },
  indicatorRow: {
    flexDirection: 'row',
    paddingHorizontal: PADDING_SIZE,
    paddingTop: PADDING_SIZE,
  },
  contentGrid: {
    padding: PADDING_SIZE,
    flexDirection: 'column',
    gap: ROW_GAP,
    overflow: 'hidden',
    borderRadius: 11,
  },
  rowWrapper: { flexDirection: 'row' },
  colIndicator: {
    width: SEAT_WIDTH,
    height: INDICATOR_HEIGHT,
    backgroundColor: '#f1f5f9',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  colIndicatorSelected: { backgroundColor: '#6366f1', borderColor: '#4f46e5' },
  indicatorText: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },
  indicatorTextSelected: { color: '#fff' },
  assetSlot: {
    width: SEAT_WIDTH,
    height: SEAT_HEIGHT,
    backgroundColor: 'transparent',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
  },
  assetSlotEmpty: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  addText: { fontSize: 18, color: '#94a3b8', fontWeight: '600' },
  resizeHitLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...Platform.select({ web: { cursor: 'ew-resize' as any } }),
  },
  resizeHitRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...Platform.select({ web: { cursor: 'ew-resize' as any } }),
  },
  resizeHandleBarVertical: {
    width: 4,
    height: '65%',
    backgroundColor: '#94a3b8',
    borderRadius: 2,
    opacity: 0.7,
  },
  resizeHandleBarVerticalActive: {
    backgroundColor: '#6366f1',
    opacity: 1,
    width: 5,
  },
  resizeHitTop: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 30,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...Platform.select({ web: { cursor: 'ns-resize' as any } }),
  },
  resizeHitBottom: {
    position: 'absolute',
    bottom: 0,
    left: 12,
    right: 12,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...Platform.select({ web: { cursor: 'ns-resize' as any } }),
  },
  resizeHandleBarHorizontal: {
    height: 3,
    width: '35%',
    maxWidth: 80,
    backgroundColor: '#cbd5e1',
    borderRadius: 2,
    opacity: 0.85,
  },
  resizeHandleBarHorizontalActive: {
    backgroundColor: '#ffffff',
    opacity: 1,
    height: 4,
  },
});
