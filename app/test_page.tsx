import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity, Platform } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { Inch, toVisualY } from '../utils/layoutMath'; // Adjust path if needed

// ==========================================
// 0. LOPA SCALE CONSTANTS (ALL IN PIXELS VIA Inch())
// ==========================================
const PX_PER_INCH = Inch(1);             // 2px per inch
const GRID_SIZE = Inch(1);               // 1-inch STA snap grid (2px)
const SEAT_WIDTH = Inch(18);             // 18" physical seat depth = 36px
const SEAT_HEIGHT = toVisualY(Inch(18)); // 18" seat pan width = 36px
const ROW_GAP = 2;                       // Vertical gap between rows
const ROW_STEP = SEAT_HEIGHT + ROW_GAP;  // Height delta per added/removed row
const DEFAULT_PITCH = Inch(28);          // Standard 28" economy pitch = 56px
const HEADER_HEIGHT = 30;
const INDICATOR_HEIGHT = 20;
const PADDING_SIZE = 1;                  // 1px edge-to-seat tolerance
const BORDER_WIDTH = 1;
const EXTRA_TOP_HEIGHT = HEADER_HEIGHT + PADDING_SIZE + INDICATOR_HEIGHT;

const INITIAL_COLS = 8;
const INITIAL_PITCHES_PX: Record<number, number> = {}; // Empty so all columns default to 28" (56px)

type ResizeEdge = 'left' | 'right' | 'top' | 'bottom' | null;

// Converts front-to-front pitch (in px) into clear legroom gap between adjacent seats
function getVisualGap(pitchPx: number) {
  'worklet';
  return Math.max(0, pitchPx - SEAT_WIDTH);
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

// ==========================================
// 1. TYPES & BATCH PITCH EDITOR COMPONENT
// ==========================================
interface BatchEditorProps {
  selectedCols: number[];
  value: string;
  onChangeText: (text: string) => void;
  onApply: () => void;
  onClearSelection: () => void;
  onDelete: () => void;
  customColumnPitchesPx: Record<number, number>;
  defaultPitchPx: number;
}

function BatchSpacingEditor({
  selectedCols,
  value,
  onChangeText,
  onApply,
  onClearSelection,
  onDelete,
  customColumnPitchesPx,
  defaultPitchPx,
}: BatchEditorProps) {
  if (selectedCols.length === 0) return null;

  const columnLabels = selectedCols.map(idx => `C${idx + 1}`).join(', ');

  return (
    <View style={editorStyles.editorOverlay}>
      <Text style={editorStyles.editorText}>Selected: {columnLabels}</Text>
      <View style={editorStyles.editorRow}>
        <TextInput
          style={editorStyles.editorInput}
          value={value}
          placeholder="Pitch (in)"
          placeholderTextColor="#94a3b8"
          keyboardType="numeric"
          onChangeText={onChangeText}
        />
        <TouchableOpacity style={editorStyles.saveButton} onPress={onApply}>
          <Text style={editorStyles.buttonText}>Apply to All</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[editorStyles.saveButton, { backgroundColor: '#64748b' }]} onPress={onClearSelection}>
          <Text style={editorStyles.buttonText}>Clear</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[editorStyles.saveButton, { backgroundColor: '#ef4444' }]} onPress={onDelete}>
          <Text style={editorStyles.buttonText}>Delete</Text>
        </TouchableOpacity>
      </View>

      <View style={editorStyles.infoRow}>
        {selectedCols.map(idx => {
          const currentPitchPx = customColumnPitchesPx[idx] ?? defaultPitchPx;
          const currentPitchIn = Math.round((currentPitchPx / PX_PER_INCH) * 10) / 10;
          return (
            <Text key={`info-${idx}`} style={editorStyles.infoText}>
              C{idx + 1}: <Text style={{ color: '#38bdf8' }}>{currentPitchIn}"</Text>
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const editorStyles = StyleSheet.create({
  editorOverlay: { position: 'absolute', top: 1, left: '10%', right: '10%', backgroundColor: '#1e293b', padding: 12, borderRadius: 8, zIndex: 999, alignItems: 'center', borderWidth: 1, borderColor: '#475569' },
  editorText: { color: '#fff', marginBottom: 8, fontSize: 13, fontWeight: 'bold' },
  editorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editorInput: { backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, width: 95, textAlign: 'center', color: '#000' },
  saveButton: { backgroundColor: '#22c55e', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 10, borderTopWidth: 1, borderTopColor: '#334155', paddingTop: 8, width: '100%' },
  infoText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
});

// ==========================================
// 2. REUSABLE LOPA SEAT BLOCK COMPONENT
// ==========================================
export interface ManualSpacingContainerProps {
  initialX: number;
  initialY: number;
  initialCols?: number;
  rowCount?: number;
  defaultPitchPx?: number;
  onLayoutUpdate?: (bounds: { x: number; y: number; width: number; height: number; cols: number; rows: number }) => void;
}

function computeExactBoxWidth(colCount: number, pitchesPxMap: Record<number, number>, fallbackPitchPx: number) {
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

function getColumnCountForWidth(boxWidth: number, pitchesPxMap: Record<number, number>, fallbackPitchPx: number) {
  'worklet';
  const availableWidth = boxWidth - PADDING_SIZE * 2 - BORDER_WIDTH * 2;
  let accumulatedWidth = 0;
  let colsCount = 0;
  while (true) {
    const gapBefore = colsCount === 0 ? 0 : getVisualGap(pitchesPxMap[colsCount] ?? fallbackPitchPx);
    if (accumulatedWidth + gapBefore + SEAT_WIDTH <= availableWidth + 0.5) {
      accumulatedWidth += gapBefore + SEAT_WIDTH;
      colsCount++;
    } else {
      break;
    }
  }
  return Math.max(1, colsCount);
}

export function ManualSpacingContainer({
  initialX,
  initialY,
  initialCols = INITIAL_COLS,
  rowCount: initialRowCount = 3,
  defaultPitchPx = DEFAULT_PITCH,
  onLayoutUpdate,
}: ManualSpacingContainerProps) {
  const startingWidth = computeExactBoxWidth(initialCols, INITIAL_PITCHES_PX, defaultPitchPx);

  const translateX = useSharedValue(initialX);
  const translateY = useSharedValue(initialY);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);
  const width = useSharedValue(startingWidth);
  const contextW = useSharedValue(0);
  const contextRows = useSharedValue(initialRowCount);

  const [currentWidth, setCurrentWidth] = useState(startingWidth);
  const [rowCount, setRowCount] = useState(initialRowCount);
  const [toggledSlots, setToggledSlots] = useState<Record<string, boolean>>({});
  const [customColumnPitchesPx, setCustomColumnPitchesPx] = useState<Record<number, number>>(INITIAL_PITCHES_PX);
  const [selectedCols, setSelectedCols] = useState<number[]>([]);
  const [tempPitchValue, setTempPitchValue] = useState<string>('');
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activeResizeEdge, setActiveResizeEdge] = useState<ResizeEdge>(null);
  const [hoveredEdge, setHoveredEdge] = useState<ResizeEdge>(null);

  const snapToGrid = (val: number) => {
    'worklet';
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  };

  useAnimatedReaction(
    () => width.value,
    (latestWidth, previousWidth) => {
      if (latestWidth !== previousWidth) {
        runOnJS(setCurrentWidth)(latestWidth);
      }
    }
  );

  const totalCols = getColumnCountForWidth(currentWidth, customColumnPitchesPx, defaultPitchPx);
  const exactHeight = rowCount * SEAT_HEIGHT + Math.max(0, rowCount - 1) * ROW_GAP + PADDING_SIZE * 2 + BORDER_WIDTH * 2;

  useEffect(() => {
    onLayoutUpdate?.({
      x: translateX.value,
      y: translateY.value,
      width: currentWidth,
      height: exactHeight,
      cols: totalCols,
      rows: rowCount,
    });
  }, [currentWidth, exactHeight, totalCols, rowCount]);

  // 1. Move whole seat block via top header bar
  const dragGesture = Gesture.Pan()
    .onStart(() => {
      contextX.value = translateX.value;
      contextY.value = translateY.value;
      runOnJS(setIsDragging)(true);
    })
    .onUpdate((e) => {
      translateX.value = contextX.value + e.translationX;
      translateY.value = contextY.value + e.translationY;
    })
    .onEnd(() => {
      translateX.value = withSpring(snapToGrid(translateX.value));
      translateY.value = withSpring(snapToGrid(translateY.value));
      runOnJS(setIsDragging)(false);
    });

  // 2. Right Edge Resize (anchors left edge)
  const resizeRightGesture = Gesture.Pan()
    .onStart(() => {
      contextW.value = width.value;
      runOnJS(setActiveResizeEdge)('right');
    })
    .onUpdate((e) => {
      const minW = SEAT_WIDTH + PADDING_SIZE * 2 + BORDER_WIDTH * 2;
      width.value = Math.max(minW, contextW.value + e.translationX);
    })
    .onEnd(() => {
      const colsAtRelease = getColumnCountForWidth(width.value, customColumnPitchesPx, defaultPitchPx);
      const tightWidth = computeExactBoxWidth(colsAtRelease, customColumnPitchesPx, defaultPitchPx);
      width.value = tightWidth;
      runOnJS(setActiveResizeEdge)(null);
    });

  // 3. Left Edge Resize (anchors right edge)
  const resizeLeftGesture = Gesture.Pan()
    .onStart(() => {
      contextW.value = width.value;
      contextX.value = translateX.value;
      runOnJS(setActiveResizeEdge)('left');
    })
    .onUpdate((e) => {
      const minW = SEAT_WIDTH + PADDING_SIZE * 2 + BORDER_WIDTH * 2;
      const rightEdge = contextX.value + contextW.value;
      const nextWidth = Math.max(minW, contextW.value - e.translationX);
      width.value = nextWidth;
      translateX.value = rightEdge - nextWidth;
    })
    .onEnd(() => {
      const rightEdge = contextX.value + contextW.value;
      const colsAtRelease = getColumnCountForWidth(width.value, customColumnPitchesPx, defaultPitchPx);
      const tightWidth = computeExactBoxWidth(colsAtRelease, customColumnPitchesPx, defaultPitchPx);
      width.value = tightWidth;
      translateX.value = rightEdge - tightWidth;
      runOnJS(setActiveResizeEdge)(null);
    });

  // 4. Bottom Edge Resize (adds/removes seat rows downward)
  const resizeBottomGesture = Gesture.Pan()
    .onStart(() => {
      contextRows.value = rowCount;
      runOnJS(setActiveResizeEdge)('bottom');
    })
    .onUpdate((e) => {
      const deltaRows = Math.round(e.translationY / ROW_STEP);
      const nextRows = Math.max(1, contextRows.value + deltaRows);
      runOnJS(setRowCount)(nextRows);
    })
    .onEnd(() => {
      runOnJS(setActiveResizeEdge)(null);
    });

  // 5. Top Edge Resize (adds/removes seat rows upward while keeping bottom edge anchored)
  const resizeTopGesture = Gesture.Pan()
    .onStart(() => {
      contextRows.value = rowCount;
      contextY.value = translateY.value;
      runOnJS(setActiveResizeEdge)('top');
    })
    .onUpdate((e) => {
      const deltaRows = Math.round(-e.translationY / ROW_STEP);
      const nextRows = Math.max(1, contextRows.value + deltaRows);
      const actualAddedRows = nextRows - contextRows.value;
      translateY.value = contextY.value - actualAddedRows * ROW_STEP;
      runOnJS(setRowCount)(nextRows);
    })
    .onEnd(() => {
      runOnJS(setActiveResizeEdge)(null);
    });

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
    width: width.value,
  }));

  const showControls = isHovered || isDragging || activeResizeEdge !== null || selectedCols.length > 0;

  const isColumnFullyDeleted = (colIdx: number, slotsMap: Record<string, boolean>) => {
    for (let rIdx = 0; rIdx < rowCount; rIdx++) {
      if (!slotsMap[`${rIdx}-${colIdx}`]) return false;
    }
    return true;
  };

  const handleColumnIndicatorPress = (colIdx: number) => {
    setSelectedCols(prev =>
      prev.includes(colIdx) ? prev.filter(idx => idx !== colIdx) : [...prev, colIdx].sort((a, b) => a - b)
    );
  };

  const applyBatchSpacing = () => {
    const parsedInches = Number(tempPitchValue);
    const requestedPitchPx = !Number.isNaN(parsedInches) && tempPitchValue.trim() !== ''
      ? Inch(parsedInches)
      : defaultPitchPx;
    const numericPitchPx = Math.max(SEAT_WIDTH, requestedPitchPx);

    const updatedPitches: Record<number, number> = { ...customColumnPitchesPx };
    selectedCols.forEach(idx => {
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
      ...Object.keys(toggledSlots).map(key => Number(key.split('-')[1]))
    );

    const compactedPitches: Record<number, number> = {};
    const compactedSlots: Record<string, boolean> = {};
    let newColIdx = 0;

    for (let oldColIdx = 0; oldColIdx <= maxStoredCol; oldColIdx++) {
      if (isColumnFullyDeleted(oldColIdx, toggledSlots)) {
        continue;
      }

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
    const exactNewWidth = computeExactBoxWidth(targetCols, compactedPitches, defaultPitchPx);

    setCustomColumnPitchesPx(compactedPitches);
    setToggledSlots(compactedSlots);
    setCurrentWidth(exactNewWidth);
    width.value = exactNewWidth;
    setSelectedCols([]);
    setTempPitchValue('');
  };

  const deleteSelectedColumns = () => {
    setToggledSlots(prev => {
      const updated = { ...prev };
      for (let rIdx = 0; rIdx < rowCount; rIdx++) {
        selectedCols.forEach(cIdx => {
          updated[`${rIdx}-${cIdx}`] = true;
        });
      }
      return updated;
    });
    setSelectedCols([]);
    setTempPitchValue('');
  };

  return (
    <View style={{ flex: 1 }}>
      <BatchSpacingEditor
        selectedCols={selectedCols}
        value={tempPitchValue}
        onChangeText={setTempPitchValue}
        onClearSelection={() => {
          setSelectedCols([]);
          setTempPitchValue('');
        }}
        onApply={applyBatchSpacing}
        onDelete={deleteSelectedColumns}
        customColumnPitchesPx={customColumnPitchesPx}
        defaultPitchPx={defaultPitchPx}
      />

      <Animated.View
        style={[
          containerStyles.boxContainer,
          showControls && containerStyles.boxContainerExpanded,
          containerStyle,
        ]}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
      >
        {showControls && (
          <View style={containerStyles.topExtension}>
            <GestureDetector gesture={dragGesture}>
              <View style={[containerStyles.dragHeader, isDragging && { cursor: 'grabbing' as any }]}>
                <Text style={containerStyles.headerText}>Hold to Drag (Tap headers to select multiple)</Text>
              </View>
            </GestureDetector>

            {/* Top Edge Resize Handle (sits on top border above the blue drag bar) */}
            <GestureDetector gesture={resizeTopGesture}>
              <View
                style={containerStyles.resizeHitTop}
                onPointerEnter={() => setHoveredEdge('top')}
                onPointerLeave={() => setHoveredEdge(null)}
              >
                <View
                  style={[
                    containerStyles.resizeHandleBarHorizontal,
                    (hoveredEdge === 'top' || activeResizeEdge === 'top') && containerStyles.resizeHandleBarHorizontalActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <View style={containerStyles.indicatorRow}>
              {Array.from({ length: totalCols }).map((_, cIdx) => {
                const isSelected = selectedCols.includes(cIdx);
                const leftMargin = cIdx === 0 ? 0 : getVisualGap(customColumnPitchesPx[cIdx] ?? defaultPitchPx);
                return (
                  <TouchableOpacity
                    key={`sel-${cIdx}`}
                    style={[containerStyles.colIndicator, { marginLeft: leftMargin }, isSelected && containerStyles.colIndicatorSelected]}
                    onPress={() => handleColumnIndicatorPress(cIdx)}
                  >
                    <Text style={[containerStyles.indicatorText, isSelected && containerStyles.indicatorTextSelected]}>C{cIdx + 1}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <View style={containerStyles.contentGrid}>
          {Array.from({ length: rowCount }).map((_, rIdx) => (
            <View key={`row-${rIdx}`} style={containerStyles.rowWrapper}>
              {Array.from({ length: totalCols }).map((_, cIdx) => {
                const key = `${rIdx}-${cIdx}`;
                const isDeleted = toggledSlots[key];
                const leftMargin = cIdx === 0 ? 0 : getVisualGap(customColumnPitchesPx[cIdx] ?? defaultPitchPx);
                return (
                  <TouchableOpacity
                    key={key}
                    activeOpacity={0.7}
                    style={[containerStyles.assetSlot, { marginLeft: leftMargin }, isDeleted && containerStyles.assetSlotEmpty]}
                    onPress={() => setToggledSlots(p => ({ ...p, [key]: !p[key] }))}
                  >
                    {isDeleted ? <Text style={containerStyles.addText}>+</Text> : <EconomySeatIcon />}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* Left, Right & Bottom Resize Handles: appear only on hover */}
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
                    (hoveredEdge === 'left' || activeResizeEdge === 'left') && containerStyles.resizeHandleBarVerticalActive,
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
                    (hoveredEdge === 'right' || activeResizeEdge === 'right') && containerStyles.resizeHandleBarVerticalActive,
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
                    (hoveredEdge === 'bottom' || activeResizeEdge === 'bottom') && containerStyles.resizeHandleBarHorizontalActive,
                  ]}
                />
              </View>
            </GestureDetector>
          </>
        )}
      </Animated.View>
    </View>
  );
}

export default function CanvasScreen() {
  return (
    <View style={screenStyles.container}>
      <View style={screenStyles.canvas}>
        <View style={[StyleSheet.absoluteFill, screenStyles.gridBackground]} />
        <ManualSpacingContainer initialX={40} initialY={80} />
      </View>
    </View>
  );
}

const containerStyles = StyleSheet.create({
  boxContainer: {
    position: 'absolute',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: BORDER_WIDTH,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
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
  dragHeader: {
    height: HEADER_HEIGHT,
    backgroundColor: '#6366f1',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'grab' as any } }),
  },
  headerText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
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

  // Vertical Left & Right Resize Handles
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

  // Horizontal Top & Bottom Resize Handles
  resizeHitTop: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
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

const screenStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#5d5d64' },
  canvas: { flex: 1, position: 'relative' },
  gridBackground: { backgroundColor: '#f4f4f6', opacity: 0.3 },
});
