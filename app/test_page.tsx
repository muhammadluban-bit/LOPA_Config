import React, { useState } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity, Platform } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';

// ==========================================
// 1. TYPES & BATCH SPACING EDITOR COMPONENT
// ==========================================
interface BatchEditorProps {
  selectedCols: number[];
  value: string;
  onChangeText: (text: string) => void;
  onApply: () => void;
  onClearSelection: () => void;
  onDelete: () => void;
  customColumnGaps: Record<number, number>;
  defaultGap: number;
}

function BatchSpacingEditor({ 
  selectedCols, 
  value, 
  onChangeText, 
  onApply, 
  onClearSelection, 
  onDelete,
  customColumnGaps,
  defaultGap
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
          placeholder="Gap px"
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
      
      {/* Bottom half display tracking active pixel values */}
      <View style={editorStyles.infoRow}>
        {selectedCols.map(idx => {
          const currentPx = customColumnGaps[idx] ?? defaultGap;
          return (
            <Text key={`info-${idx}`} style={editorStyles.infoText}>
              C{idx + 1}: <Text style={{ color: '#38bdf8' }}>{currentPx}px</Text>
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
  editorInput: { backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, width: 90, textAlign: 'center', color: '#000' },
  saveButton: { backgroundColor: '#22c55e', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 10, borderTopWidth: 1, borderTopColor: '#334155', paddingTop: 8, width: '100%' },
  infoText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' }
});

// ==========================================
// 2. WORKSPACE ENGINE & ENTRY CANVAS SCREEN
// ==========================================
const GRID_SIZE = 20; 
const ASSET_SIZE = 50; 
const HEADER_HEIGHT = 30;
const INDICATOR_HEIGHT = 20;
const PADDING_SIZE = 8;
const ROW_COUNT = 3; 
const EXTRA_TOP_HEIGHT = HEADER_HEIGHT + PADDING_SIZE + INDICATOR_HEIGHT;

export function ManualSpacingContainer({ initialX, initialY }: { initialX: number; initialY: number }) {
  const translateX = useSharedValue(initialX);
  const translateY = useSharedValue(initialY);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);
  const width = useSharedValue(540);
  const contextW = useSharedValue(0);

  const [currentWidth, setCurrentWidth] = useState(540);
  const [toggledSlots, setToggledSlots] = useState<Record<string, boolean>>({});
  const [defaultGap] = useState<number>(8);
  const [customColumnGaps, setCustomColumnGaps] = useState<Record<number, number>>({ 1: 30, 3: 50 });
  const [selectedCols, setSelectedCols] = useState<number[]>([]);
  const [tempGapValue, setTempGapValue] = useState<string>('');
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isHandleHovered, setIsHandleHovered] = useState(false);

  const snapToGrid = (val: number) => { 'worklet'; return Math.round(val / GRID_SIZE) * GRID_SIZE; };

  useAnimatedReaction(
    () => width.value,
    (latestWidth, previousWidth) => {
      if (latestWidth !== previousWidth) {
        runOnJS(setCurrentWidth)(latestWidth);
      }
    }
  );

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

  const resizeGesture = Gesture.Pan()
    .onStart(() => {
      contextW.value = width.value;
      runOnJS(setIsResizing)(true);
    })
    .onUpdate((e) => {
      width.value = Math.max(160, contextW.value + e.translationX);
    })
    .onEnd(() => {
      width.value = withSpring(snapToGrid(width.value));
      runOnJS(setIsResizing)(false);
    });

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
    width: width.value,
  }));

  const availableWidth = currentWidth - (PADDING_SIZE * 2);
  let accumulatedWidth = 0, colsCount = 0;
  while (accumulatedWidth + ASSET_SIZE <= availableWidth) {
    accumulatedWidth += ASSET_SIZE + (customColumnGaps[colsCount] ?? defaultGap);
    colsCount++;
  }
  const totalCols = Math.max(1, colsCount);

  const showControls = isHovered || isDragging || isResizing || selectedCols.length > 0;

  // Helper to check if every row in a column is deleted ('+')
  const isColumnFullyDeleted = (colIdx: number, slotsMap: Record<string, boolean>) => {
    for (let rIdx = 0; rIdx < ROW_COUNT; rIdx++) {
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
    const numericValue = Math.max(0, Number(tempGapValue) || 0);

    // 1. Apply the new spacing to the selected columns first
    const updatedGaps: Record<number, number> = { ...customColumnGaps };
    selectedCols.forEach(idx => {
      updatedGaps[idx] = numericValue;
    });

    // 2. Find highest column index across current view and stored maps
    const maxStoredCol = Math.max(
      totalCols - 1,
      ...Object.keys(updatedGaps).map(Number),
      ...Object.keys(toggledSlots).map(key => Number(key.split('-')[1]))
    );

    // 3. Collapse any completely deleted columns & shift remaining columns left
    const compactedGaps: Record<number, number> = {};
    const compactedSlots: Record<string, boolean> = {};
    let newColIdx = 0;

    for (let oldColIdx = 0; oldColIdx <= maxStoredCol; oldColIdx++) {
      if (isColumnFullyDeleted(oldColIdx, toggledSlots)) {
        // Skip this deleted column so subsequent columns take its space & reset C-numbers
        continue;
      }

      if (updatedGaps[oldColIdx] !== undefined) {
        compactedGaps[newColIdx] = updatedGaps[oldColIdx];
      }

      for (let rIdx = 0; rIdx < ROW_COUNT; rIdx++) {
        if (toggledSlots[`${rIdx}-${oldColIdx}`]) {
          compactedSlots[`${rIdx}-${newColIdx}`] = true;
        }
      }

      newColIdx++;
    }

    setCustomColumnGaps(compactedGaps);
    setToggledSlots(compactedSlots);
    setSelectedCols([]);
    setTempGapValue('');
  };

  const deleteSelectedColumns = () => {
    setToggledSlots(prev => {
      const updated = { ...prev };
      for (let rIdx = 0; rIdx < ROW_COUNT; rIdx++) {
        selectedCols.forEach(cIdx => {
          updated[`${rIdx}-${cIdx}`] = true; 
        });
      }
      return updated;
    });
    setSelectedCols([]);
    setTempGapValue('');
  };

  return (
    <View style={{ flex: 1 }}>
      <BatchSpacingEditor 
        selectedCols={selectedCols} value={tempGapValue} onChangeText={setTempGapValue}
        onClearSelection={() => { setSelectedCols([]); setTempGapValue(''); }}
        onApply={applyBatchSpacing} onDelete={deleteSelectedColumns}
        customColumnGaps={customColumnGaps} defaultGap={defaultGap}
      />

      <Animated.View 
        style={[
          containerStyles.boxContainer, 
          showControls && containerStyles.boxContainerExpanded,
          containerStyle
        ]}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
      >
        {/* Upward-expanding header + column indicator strip */}
        {showControls && (
          <View style={containerStyles.topExtension}>
            <GestureDetector gesture={dragGesture}>
              <View style={[containerStyles.dragHeader, isDragging && { cursor: 'grabbing' as any }]}>
                <Text style={containerStyles.headerText}>Hold to Drag (Tap headers to select multiple)</Text>
              </View>
            </GestureDetector>

            <View style={containerStyles.indicatorRow}>
              {Array.from({ length: totalCols }).map((_, cIdx) => {
                const isSelected = selectedCols.includes(cIdx);
                const rightMargin = customColumnGaps[cIdx] ?? defaultGap;
                return (
                  <TouchableOpacity 
                    key={`sel-${cIdx}`} 
                    style={[containerStyles.colIndicator, { marginRight: rightMargin }, isSelected && containerStyles.colIndicatorSelected]} 
                    onPress={() => handleColumnIndicatorPress(cIdx)}
                  >
                    <Text style={[containerStyles.indicatorText, isSelected && containerStyles.indicatorTextSelected]}>C{cIdx + 1}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Fixed-position asset grid */}
        <View style={containerStyles.contentGrid}>
          {Array.from({ length: ROW_COUNT }).map((_, rIdx) => (
            <View key={`row-${rIdx}`} style={containerStyles.rowWrapper}>
              {Array.from({ length: totalCols }).map((_, cIdx) => {
                const key = `${rIdx}-${cIdx}`, isDeleted = toggledSlots[key];
                const rightMargin = customColumnGaps[cIdx] ?? defaultGap;
                return (
                  <TouchableOpacity key={key} activeOpacity={0.7} style={[containerStyles.assetSlot, { marginRight: rightMargin }, isDeleted && containerStyles.assetSlotEmpty]} onPress={() => setToggledSlots(p => ({ ...p, [key]: !p[key] }))}>
                    {isDeleted ? <Text style={containerStyles.addText}>+</Text> : <Text style={containerStyles.assetText}>📦</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* Thin right resize handle with wider invisible grab target & ew-resize cursor */}
        <GestureDetector gesture={resizeGesture}>
          <View
            style={containerStyles.resizeHitArea}
            onPointerEnter={() => setIsHandleHovered(true)}
            onPointerLeave={() => setIsHandleHovered(false)}
          >
            <View
              style={[
                containerStyles.resizeHandleBar,
                (isHandleHovered || isResizing) && containerStyles.resizeHandleBarActive,
              ]}
            />
          </View>
        </GestureDetector>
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
    borderWidth: 1, 
    borderColor: '#e2e8f0', 
    shadowColor: '#000', 
    shadowOpacity: 0.15, 
    shadowRadius: 8, 
    elevation: 5 
  },
  boxContainerExpanded: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 0,
  },
  topExtension: {
    position: 'absolute',
    top: -EXTRA_TOP_HEIGHT,
    left: -1,
    right: -1,
    height: EXTRA_TOP_HEIGHT,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 1,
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
    paddingTop: PADDING_SIZE 
  },
  contentGrid: { 
    padding: PADDING_SIZE, 
    flexDirection: 'column', 
    gap: 8, 
    overflow: 'hidden', 
    borderRadius: 11 
  },
  rowWrapper: { flexDirection: 'row' },
  colIndicator: { width: ASSET_SIZE, height: INDICATOR_HEIGHT, backgroundColor: '#f1f5f9', borderRadius: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  colIndicatorSelected: { backgroundColor: '#6366f1', borderColor: '#4f46e5' },
  indicatorText: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },
  indicatorTextSelected: { color: '#fff' },
  assetSlot: { width: ASSET_SIZE, height: ASSET_SIZE, backgroundColor: '#e0e7ff', borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#818cf8' },
  assetSlotEmpty: { backgroundColor: '#f1f5f9', borderColor: '#cbd5e1', borderStyle: 'dashed' },
  assetText: { fontSize: 18 },
  addText: { fontSize: 18, color: '#94a3b8', fontWeight: '600' },
  resizeHitArea: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'ew-resize' as any } }),
  },
  resizeHandleBar: {
    width: 4,
    height: '65%',
    backgroundColor: '#94a3b8',
    borderRadius: 2,
    opacity: 0.7,
  },
  resizeHandleBarActive: {
    backgroundColor: '#6366f1',
    opacity: 1,
    width: 5,
  },
});

const screenStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#5d5d64' },
  canvas: { flex: 1, position: 'relative' },
  gridBackground: { backgroundColor: '#f4f4f6', opacity: 0.3 }
});
