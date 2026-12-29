import React, { useState } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity } from 'react-native';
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
  customColumnGaps: Record<number, number>; // Added to track current pixel gaps
  defaultGap: number;                        // Added to fallback to standard layout gap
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
const PADDING_SIZE = 8;
const ROW_COUNT = 3; 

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

  const snapToGrid = (val: number) => { 'worklet'; return Math.round(val / GRID_SIZE) * GRID_SIZE; };

  // Sync shared width to React state immediately on every frame change
  useAnimatedReaction(
    () => width.value,
    (latestWidth, previousWidth) => {
      if (latestWidth !== previousWidth) {
        runOnJS(setCurrentWidth)(latestWidth);
      }
    }
  );

  const dragGesture = Gesture.Pan()
    .onStart(() => { contextX.value = translateX.value; contextY.value = translateY.value; })
    .onUpdate((e) => { translateX.value = contextX.value + e.translationX; translateY.value = contextY.value + e.translationY; })
    .onEnd(() => { translateX.value = withSpring(snapToGrid(translateX.value)); translateY.value = withSpring(snapToGrid(translateY.value)); });

  const resizeGesture = Gesture.Pan()
    .onStart(() => { contextW.value = width.value; })
    .onUpdate((e) => { width.value = Math.max(160, contextW.value + e.translationX); })
    .onEnd(() => { width.value = withSpring(snapToGrid(width.value)); });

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

  const handleColumnIndicatorPress = (colIdx: number) => {
    setSelectedCols(prev => 
      prev.includes(colIdx) ? prev.filter(idx => idx !== colIdx) : [...prev, colIdx].sort((a, b) => a - b)
    );
  };

  const applyBatchSpacing = () => {
    const numericValue = Math.max(0, Number(tempGapValue) || 0);
    setCustomColumnGaps(prev => {
      const updated = { ...prev };
      selectedCols.forEach(idx => { updated[idx] = numericValue; });
      return updated;
    });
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

      <Animated.View style={[containerStyles.boxContainer, containerStyle]}>
        <GestureDetector gesture={dragGesture}>
          <View style={containerStyles.dragHeader}><Text style={containerStyles.headerText}>Hold to Drag (Tap headers to select multiple)</Text></View>
        </GestureDetector>

        <View style={containerStyles.contentGrid}>
          <View style={containerStyles.rowWrapper}>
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
        <GestureDetector gesture={resizeGesture}><View style={containerStyles.resizeHandleRight} /></GestureDetector>
      </Animated.View>
    </View>
  );
}

export default function CanvasScreen() {
  return (
    <View style={screenStyles.container}>
      <View style={screenStyles.canvas}>
        <View style={[StyleSheet.absoluteFill, screenStyles.gridBackground]} />
        <ManualSpacingContainer initialX={40} initialY={40} />
      </View>
    </View>
  );
}

const containerStyles = StyleSheet.create({
  boxContainer: { position: 'absolute', overflow: 'hidden', backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingBottom: PADDING_SIZE, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 5 },
  dragHeader: { height: HEADER_HEIGHT, backgroundColor: '#6366f1', borderTopLeftRadius: 11, borderTopRightRadius: 11, alignItems: 'center', justifyContent: 'center' },
  headerText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  contentGrid: { padding: PADDING_SIZE, flexDirection: 'column', gap: 8 },
  rowWrapper: { flexDirection: 'row' },
  colIndicator: { width: ASSET_SIZE, height: 20, backgroundColor: '#f1f5f9', borderRadius: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
  colIndicatorSelected: { backgroundColor: '#6366f1', borderColor: '#4f46e5' },
  indicatorText: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },
  indicatorTextSelected: { color: '#fff' },
  assetSlot: { width: ASSET_SIZE, height: ASSET_SIZE, backgroundColor: '#e0e7ff', borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#818cf8' },
  assetSlotEmpty: { backgroundColor: '#f1f5f9', borderColor: '#cbd5e1', borderStyle: 'dashed' },
  assetText: { fontSize: 18 },
  addText: { fontSize: 18, color: '#94a3b8', fontWeight: '600' },
  resizeHandleRight: { position: 'absolute', right: 0, top: HEADER_HEIGHT, bottom: 0, width: 12, backgroundColor: '#475569', borderTopLeftRadius: 4, borderBottomRightRadius: 11, opacity: 0.8 }
});

const screenStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#5d5d64' },
  canvas: { flex: 1, position: 'relative' },
  gridBackground: { backgroundColor: '#f4f4f6', opacity: 0.3 }
});
