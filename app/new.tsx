import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
  ScrollView,
  Platform,
} from 'react-native';
import React, { useState, useMemo, useRef, useCallback } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { smia } from '../styles/styles.new';
import Grid from '../components/Grid';
import AircraftSelector from '../components/AircraftSelector';
import LopaCanvas from '../components/LopaCanvas';
import DockSpawnerItem, {
  DockDragGhost,
  GridViewportInfo,
} from '../components/DockSpawnerItem';
import {
  DEFAULT_PITCH,
  ManualSpacingContainerHandle,
  PX_PER_INCH,
} from '../components/ManualSpacingContainer';
import { AIRCRAFT_LIST } from '../data/aircraftConfigs';
import { useLopaCanvas } from '../hooks/useLopaCanvas';
import PlacedItemsTable from '../components/PlacedItemsTable';
import { Y_SCALE_FACTOR } from '../utils/layoutMath';

export default function New() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const stilo = smia(isMobile);

  const RULER_HEIGHT = 30;

  const {
    activeAircraft,
    activeCategory,
    activeCategoryIdx,
    setActiveCategoryIdx,
    selectAircraft,
    squares,
    spawnPlacedItem,
    placeInZone,
    updateItemPosition,
    updateItemDimensions,
    clearZone,
    destroyItem,
  } = useLopaCanvas('a320');

  const [highlightedZoneIds, setHighlightedZoneIds] = useState<string[] | null>(
    null
  );
  const [dragHighlightColor, setDragHighlightColor] = useState<string | null>(
    null
  );
  const [dragGhost, setDragGhost] = useState<DockDragGhost | null>(null);
  const rootContainerRef = useRef<View>(null);
  const rootOffsetRef = useRef({ x: 0, y: 0 });

  const measureRootOffset = useCallback(() => {
    rootContainerRef.current?.measureInWindow((x, y) => {
      rootOffsetRef.current = { x, y };
    });
  }, []);

  const seatBlockRefs = useRef<
    Record<string, ManualSpacingContainerHandle | null>
  >({});
  const [activeSeatEditor, setActiveSeatEditor] = useState<{
    squareId: string;
    selectedCols: number[];
    customColumnPitchesPx: Record<number, number>;
  } | null>(null);
  const [tempPitchInput, setTempPitchInput] = useState<string>('');

  const handleSeatBlockRef = useCallback(
    (squareId: string, ref: ManualSpacingContainerHandle | null) => {
      seatBlockRefs.current[squareId] = ref;
    },
    []
  );

  const handleSeatSelectionChange = useCallback(
    (
      squareId: string,
      selectedCols: number[],
      customColumnPitchesPx: Record<number, number>
    ) => {
      if (selectedCols.length === 0) {
        setActiveSeatEditor((prev) =>
          prev?.squareId === squareId ? null : prev
        );
      } else {
        setActiveSeatEditor({
          squareId,
          selectedCols,
          customColumnPitchesPx,
        });
      }
    },
    []
  );

  const activeSeatMeta = useMemo(() => {
    if (!activeSeatEditor) return null;
    const target = squares.find((sq) => sq.id === activeSeatEditor.squareId);
    if (!target) return null;

    const zone = activeAircraft.zones.find((z) => z.id === target.parentRectId);
    const rowPrefix = zone?.rowPrefix ?? 'C';
    const defaultPitch =
      target.typeConfig.seatConfig?.defaultPitch ?? DEFAULT_PITCH;

    const leftSiblings = squares.filter(
      (sq) =>
        sq.id !== target.id &&
        sq.typeConfig.seatConfig &&
        sq.parentRectId === target.parentRectId &&
        sq.xPos < target.xPos
    );

    const colOffset = leftSiblings.reduce(
      (sum, sq) =>
        sum +
        (sq.seatGridState?.cols ??
          sq.typeConfig.seatConfig?.initialCols ??
          1),
      0
    );

    return { rowPrefix, colOffset, defaultPitch };
  }, [activeSeatEditor, squares, activeAircraft.zones]);

  const handleApplyPitch = () => {
    if (!activeSeatEditor) return;
    const basePitch = activeSeatMeta?.defaultPitch ?? DEFAULT_PITCH;
    const parsedIn = Number(tempPitchInput);
    const pitchToApply =
      !Number.isNaN(parsedIn) && tempPitchInput.trim() !== ''
        ? parsedIn
        : basePitch / PX_PER_INCH;
    seatBlockRefs.current[activeSeatEditor.squareId]?.applyPitchInches(
      pitchToApply
    );
    setTempPitchInput('');
  };

  const handleDeleteSelectedCols = () => {
    if (!activeSeatEditor) return;
    seatBlockRefs.current[activeSeatEditor.squareId]?.deleteSelectedColumns();
    setTempPitchInput('');
  };

  const handleClearSeatSelection = () => {
    if (!activeSeatEditor) return;
    seatBlockRefs.current[activeSeatEditor.squareId]?.clearSelection();
    setTempPitchInput('');
  };

  const handleEditMonumentFromTable = useCallback(
    (id: string, nextSta: number, nextY: number) => {
      const target = squares.find((sq) => sq.id === id);
      if (!target || !target.parentRectId) return;
      const zone = activeAircraft.zones.find(
        (z) => z.id === target.parentRectId
      );
      const rawX = nextSta * PX_PER_INCH;
      if (!zone) {
        updateItemPosition(id, rawX, nextY);
        return;
      }
      const clampedX = Math.max(
        zone.left,
        Math.min(rawX, zone.left + zone.width - target.typeConfig.width)
      );
      const clampedY = Math.max(
        zone.top,
        Math.min(nextY, zone.top + zone.height - target.typeConfig.height)
      );
      placeInZone(id, zone.id, clampedX, clampedY);
    },
    [squares, activeAircraft.zones, updateItemPosition, placeInZone]
  );

  const handleEditSeatRowFromTable = useCallback(
    (
      blockId: string,
      colIndex: number,
      nextSta: number,
      nextPitchIn: number
    ) => {
      seatBlockRefs.current[blockId]?.setColumnPitchInches(
        colIndex,
        nextPitchIn
      );

      if (colIndex === 0) {
        const block = squares.find((sq) => sq.id === blockId);
        const zone = activeAircraft.zones.find(
          (z) => z.id === block?.parentRectId
        );
        if (block && zone) {
          const rawX = nextSta * PX_PER_INCH - 2;
          const clampedX = Math.max(
            zone.left,
            Math.min(rawX, zone.left + zone.width - block.typeConfig.width)
          );
          placeInZone(block.id, zone.id, clampedX, block.yPos);
        }
      }
    },
    [squares, activeAircraft.zones, placeInZone]
  );

  const handleDeleteSeatRowFromTable = useCallback(
    (blockId: string, colIndex: number) => {
      seatBlockRefs.current[blockId]?.deleteColumnAtIndex(colIndex);
    },
    []
  );

  const handleDragStateChange = (
    allowedZoneIds: string[] | null,
    color?: string
  ) => {
    setHighlightedZoneIds(allowedZoneIds);
    setDragHighlightColor(allowedZoneIds ? color ?? null : null);
  };

  const [zoom, setZoom] = useState<number>(1);
  const [isHandToolActive, setIsHandToolActive] = useState<boolean>(false);

  const verticalScrollRef = useRef<ScrollView>(null);
  const horizontalScrollRef = useRef<ScrollView>(null);
  const gridWrapperRef = useRef<View>(null);
  const gridOriginRef = useRef({ x: 0, y: 0 });

  const scrollPosition = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, scrollX: 0, scrollY: 0 });

  const measureGridOrigin = useCallback(() => {
    gridWrapperRef.current?.measureInWindow((x, y) => {
      gridOriginRef.current = { x, y };
    });
  }, []);

  const getViewportInfo = useCallback((): GridViewportInfo => {
    measureGridOrigin();
    return {
      originX: gridOriginRef.current.x,
      originY: gridOriginRef.current.y,
      rulerHeight: RULER_HEIGHT,
      zoom,
      isMobile,
      canvasHeight: activeAircraft.canvasHeight * Y_SCALE_FACTOR,
      yScale: Y_SCALE_FACTOR,
    };
  }, [measureGridOrigin, zoom, isMobile, activeAircraft.canvasHeight]);

  const zoomIn = () => setZoom((z) => Math.min(z * 1.2, 5));
  const zoomOut = () => setZoom((z) => Math.max(z / 1.2, 0.2));
  const handleReset = () => setZoom(1);

  const canvasWidth = useMemo(() => {
    const baseCols = isMobile
      ? activeAircraft.canvasHeight * Y_SCALE_FACTOR
      : activeAircraft.canvasWidth;
    const gridPx = baseCols * zoom;
    return isMobile ? gridPx + RULER_HEIGHT * zoom : gridPx;
  }, [isMobile, activeAircraft.canvasWidth, activeAircraft.canvasHeight, zoom]);

  const canvasHeight = useMemo(() => {
    const baseRows = isMobile
      ? activeAircraft.canvasWidth
      : activeAircraft.canvasHeight * Y_SCALE_FACTOR;
    const gridPx = baseRows * zoom;
    return isMobile ? gridPx : gridPx + RULER_HEIGHT * zoom;
  }, [isMobile, activeAircraft.canvasWidth, activeAircraft.canvasHeight, zoom]);

  const handleMouseDown = (e: any) => {
    if (!isHandToolActive) return;
    isDragging.current = true;
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      scrollX: scrollPosition.current.x,
      scrollY: scrollPosition.current.y,
    };
  };

  const handleMouseMove = (e: any) => {
    if (!isDragging.current || !isHandToolActive) return;

    const deltaX = e.clientX - dragStart.current.x;
    const deltaY = e.clientY - dragStart.current.y;

    horizontalScrollRef.current?.scrollTo({
      x: dragStart.current.scrollX - deltaX,
      animated: false,
    });
    verticalScrollRef.current?.scrollTo({
      y: dragStart.current.scrollY - deltaY,
      animated: false,
    });
  };

  const handleMouseUpOrLeave = () => {
    isDragging.current = false;
  };

  const handleWebWheel = (e: any) => {
    if (!isHandToolActive && Platform.OS === 'web') {
      verticalScrollRef.current?.scrollTo({
        y: scrollPosition.current.y + e.deltaY,
        animated: false,
      });
      horizontalScrollRef.current?.scrollTo({
        x: scrollPosition.current.x + e.deltaX,
        animated: false,
      });
    }
  };
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View
        ref={rootContainerRef}
        onLayout={measureRootOffset}
        style={stilo.container}
      >
        <View style={stilo.header}>
          <View style={stilo.navLinksContainer}>
            <View style={stilo.logoPlaceholder} />
            <TouchableOpacity style={stilo.navLink}>
              <Text style={stilo.navLinkText}>Home</Text>
            </TouchableOpacity>
            <TouchableOpacity style={stilo.navLink}>
              <Text style={stilo.navLinkText}>About</Text>
            </TouchableOpacity>
            <TouchableOpacity style={stilo.navLink}>
              <Text style={stilo.navLinkText}>Explore</Text>
            </TouchableOpacity>
            <TouchableOpacity style={stilo.navLink}>
              <Text style={stilo.navLinkText}>Configure</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={[
            stilo.box,
            stilo.box1,
            { overflow: 'hidden', zIndex: 1, elevation: 1 },
          ]}
        >
          {activeSeatEditor && activeSeatEditor.selectedCols.length > 0 && (
            <View style={localStyles.pitchEditorOverlay}>
              <Text style={localStyles.pitchEditorTitle}>
                Selected:{' '}
                {activeSeatEditor.selectedCols
                  .map(
                    (idx) =>
                      `${activeSeatMeta?.rowPrefix ?? 'C'}${
                        (activeSeatMeta?.colOffset ?? 0) + idx + 1
                      }`
                  )
                  .join(', ')}
              </Text>
              <View style={localStyles.pitchEditorRow}>
                <TextInput
                  style={localStyles.pitchInput}
                  value={tempPitchInput}
                  placeholder="Pitch (in)"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                  returnKeyType="done"
                  onSubmitEditing={handleApplyPitch}
                  onChangeText={setTempPitchInput}
                />
                <TouchableOpacity
                  style={localStyles.pitchApplyBtn}
                  onPress={handleApplyPitch}
                >
                  <Text style={localStyles.buttonText}>Apply to All</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    localStyles.pitchApplyBtn,
                    { backgroundColor: '#64748b' },
                  ]}
                  onPress={handleClearSeatSelection}
                >
                  <Text style={localStyles.buttonText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    localStyles.pitchApplyBtn,
                    { backgroundColor: '#ef4444' },
                  ]}
                  onPress={handleDeleteSelectedCols}
                >
                  <Text style={localStyles.buttonText}>Delete</Text>
                </TouchableOpacity>
              </View>

              <View style={localStyles.pitchInfoRow}>
                {activeSeatEditor.selectedCols.map((idx) => {
                  const basePitch =
                    activeSeatMeta?.defaultPitch ?? DEFAULT_PITCH;
                  const currentPitchPx =
                    activeSeatEditor.customColumnPitchesPx[idx] ?? basePitch;
                  const currentPitchIn =
                    Math.round((currentPitchPx / PX_PER_INCH) * 10) / 10;
                  const label = `${activeSeatMeta?.rowPrefix ?? 'C'}${
                    (activeSeatMeta?.colOffset ?? 0) + idx + 1
                  }`;
                  return (
                    <Text
                      key={`pitch-info-${idx}`}
                      style={localStyles.pitchInfoText}
                    >
                      {label}:{' '}
                      <Text style={{ color: '#38bdf8' }}>{currentPitchIn}"</Text>
                    </Text>
                  );
                })}
              </View>
            </View>
          )}

          <View style={stilo.controls}>
            <Pressable
              style={[
                stilo.button,
                isHandToolActive && { backgroundColor: '#083972' },
              ]}
              onPress={() => setIsHandToolActive(!isHandToolActive)}
            >
              <Text
                style={[
                  stilo.buttonText,
                  isHandToolActive && { color: '#fff' },
                ]}
              >
                {isHandToolActive ? '✋ Panning' : '✋'}
              </Text>
            </Pressable>

            <Pressable style={stilo.button} onPress={zoomIn}>
              <Text style={stilo.buttonText}>+</Text>
            </Pressable>
            <Pressable style={stilo.button} onPress={zoomOut}>
              <Text style={stilo.buttonText}>-</Text>
            </Pressable>
            <Pressable style={stilo.button} onPress={handleReset}>
              <Text style={stilo.buttonText}>Reset</Text>
            </Pressable>
          </View>

          <ScrollView
            ref={verticalScrollRef}
            style={stilo.verticalScroll}
            contentContainerStyle={stilo.scrollContent}
            scrollEnabled={!isHandToolActive}
            onScroll={(e) => {
              scrollPosition.current.y = e.nativeEvent.contentOffset.y;
              measureGridOrigin();
            }}
            scrollEventThrottle={16}
          >
            <ScrollView
              ref={horizontalScrollRef}
              horizontal
              style={stilo.horizontalScroll}
              contentContainerStyle={stilo.scrollContent}
              scrollEnabled={!isHandToolActive}
              onScroll={(e) => {
                scrollPosition.current.x = e.nativeEvent.contentOffset.x;
                measureGridOrigin();
              }}
              scrollEventThrottle={16}
            >
              <View
                {...Platform.select({
                  web: {
                    onMouseDown: handleMouseDown,
                    onMouseMove: handleMouseMove,
                    onMouseUp: handleMouseUpOrLeave,
                    onMouseLeave: handleMouseUpOrLeave,
                    onWheel: handleWebWheel,
                  },
                })}
                style={Platform.select({
                  web: {
                    cursor: isHandToolActive
                      ? isDragging.current
                        ? 'grabbing'
                        : 'grab'
                      : 'default',
                    userSelect: isHandToolActive ? 'none' : 'auto',
                  } as any,
                })}
              >
                <View
                  ref={gridWrapperRef}
                  onLayout={measureGridOrigin}
                  style={{
                    width: canvasWidth,
                    height: canvasHeight,
                    position: 'relative',
                    overflow: 'visible',
                  }}
                >
                  <Grid
                    isMobile={isMobile}
                    rulerHeight={RULER_HEIGHT}
                    width={canvasWidth}
                    height={canvasHeight}
                    zoom={zoom}
                  />
                  <LopaCanvas
                    aircraft={activeAircraft}
                    squares={squares}
                    rulerHeight={RULER_HEIGHT}
                    zoom={zoom}
                    yScale={Y_SCALE_FACTOR}
                    isMobile={isMobile}
                    isHandToolActive={isHandToolActive}
                    highlightedZoneIds={highlightedZoneIds}
                    highlightColor={dragHighlightColor ?? activeCategory.color}
                    onDragStateChange={handleDragStateChange}
                    onPlaceInZone={placeInZone}
                    onDragMove={updateItemPosition}
                    onClearZone={clearZone}
                    onDestroyItem={destroyItem}
                    onUpdateDimensions={updateItemDimensions}
                    onSeatSelectionChange={handleSeatSelectionChange}
                    onSeatBlockRef={handleSeatBlockRef}
                  />
                </View>
              </View>
            </ScrollView>
          </ScrollView>
        </View>

        <View
          style={[stilo.box, stilo.box2, localStyles.controlTray]}
          onTouchStart={() => {
            measureGridOrigin();
            measureRootOffset();
          }}
          {...Platform.select({
            web: {
              onPointerDown: () => {
                measureGridOrigin();
                measureRootOffset();
              },
            },
          })}
        >
          <ScrollView
            style={localStyles.trayScroll}
            contentContainerStyle={localStyles.trayScrollContent}
            showsVerticalScrollIndicator={true}
          >
            <AircraftSelector
              options={AIRCRAFT_LIST}
              selectedId={activeAircraft.id}
              onSelect={(id) => {
                setActiveSeatEditor(null);
                selectAircraft(id);
              }}
            />

            <View style={localStyles.selectorContainer}>
              {activeAircraft.catalog.map((cat, idx) => (
                <TouchableOpacity
                  key={cat.category}
                  style={[
                    localStyles.selectorButton,
                    { backgroundColor: cat.color },
                    activeCategoryIdx === idx && localStyles.activeButton,
                  ]}
                  onPress={() => setActiveCategoryIdx(idx)}
                >
                  <Text style={localStyles.buttonText}>{cat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={localStyles.dockRow}>
              {activeCategory.subTypes.map((sub) => (
                <DockSpawnerItem
                  key={`${activeAircraft.id}-${sub.id}`}
                  subType={sub}
                  category={activeCategory}
                  zones={activeAircraft.zones}
                  allItems={squares}
                  getViewportInfo={getViewportInfo}
                  onDragStateChange={handleDragStateChange}
                  onDragGhostUpdate={setDragGhost}
                  onDropInZone={spawnPlacedItem}
                />
              ))}
            </View>

            <PlacedItemsTable
              items={squares}
              zones={activeAircraft.zones}
              onEditMonument={handleEditMonumentFromTable}
              onDeleteMonument={destroyItem}
              onEditSeatRow={handleEditSeatRowFromTable}
              onDeleteSeatRow={handleDeleteSeatRowFromTable}
            />
          </ScrollView>
        </View>

        {dragGhost && (
          <View
            pointerEvents="none"
            style={[
              localStyles.rootDragGhost,
              {
                width: dragGhost.subType.width * zoom,
                height: dragGhost.subType.height * zoom * Y_SCALE_FACTOR,
                backgroundColor: dragGhost.color,
                left:
                  dragGhost.absX -
                  rootOffsetRef.current.x -
                  (dragGhost.subType.width * zoom) / 2,
                top:
                  dragGhost.absY -
                  rootOffsetRef.current.y -
                  (dragGhost.subType.height * zoom * Y_SCALE_FACTOR) / 2,
                transform: isMobile ? [{ rotate: '90deg' }] : [],
              },
            ]}
          >
            <Text style={localStyles.buttonText}>
              {dragGhost.subType.label}
            </Text>
          </View>
        )}
      </View>
    </GestureHandlerRootView>
  );
}

const localStyles = StyleSheet.create({
  controlTray: {
    flex: 1,
    minHeight: 0,
    zIndex: 10,
    elevation: 10,
    overflow: 'hidden',
  },
  trayScroll: {
    flex: 1,
    width: '100%',
  },
  trayScrollContent: {
    alignItems: 'center',
    paddingBottom: 240,
  },
  selectorContainer: {
    flexDirection: 'row',
    marginTop: 4,
    gap: 10,
  },
  selectorButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    opacity: 0.5,
  },
  activeButton: {
    opacity: 1,
    borderWidth: 2,
    borderColor: '#1A1D20',
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  dockRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
  },
  rootDragGhost: {
    position: 'absolute',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99999,
    elevation: 99999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    opacity: 0.92,
  },
  pitchEditorOverlay: {
    position: 'absolute',
    top: 10,
    left: 14,
    backgroundColor: '#1e293b',
    padding: 10,
    borderRadius: 8,
    zIndex: 999,
    borderWidth: 1,
    borderColor: '#475569',
    alignItems: 'center',
  },
  pitchEditorTitle: {
    color: '#fff',
    marginBottom: 6,
    fontSize: 12,
    fontWeight: 'bold',
  },
  pitchEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pitchInput: {
    backgroundColor: '#fff',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    width: 82,
    textAlign: 'center',
    color: '#000',
    fontSize: 12,
  },
  pitchApplyBtn: {
    backgroundColor: '#22c55e',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },
  pitchInfoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 6,
  },
  pitchInfoText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
});
