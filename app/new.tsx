import {
  Pressable,
  StyleSheet,
  Text,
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
  GridViewportInfo,
} from '../components/DockSpawnerItem';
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
    clearZone,
    destroyItem,
  } = useLopaCanvas('a320');

  const [highlightedZoneIds, setHighlightedZoneIds] = useState<string[] | null>(
    null
  );

  const [dragHighlightColor, setDragHighlightColor] = useState<string | null>(
  null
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
      <View style={stilo.container}>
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
        <View style={[stilo.box, stilo.box1, { overflow: 'hidden' }]}>
          <View style={stilo.controls}>
            <Pressable
              style={[
                stilo.button,
                isHandToolActive && { backgroundColor: '#083972' },
              ]}
              onPress={() => setIsHandToolActive(!isHandToolActive)}>
              <Text
                style={[
                  stilo.buttonText,
                  isHandToolActive && { color: '#fff' },
                ]}>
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
            scrollEventThrottle={16}>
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
              scrollEventThrottle={16}>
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
                })}>
                <View
                  ref={gridWrapperRef}
                  onLayout={measureGridOrigin}
                  style={{
                    width: canvasWidth,
                    height: canvasHeight,
                    position: 'relative',
                    overflow: 'visible',
                  }}>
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
                  />
                </View>
              </View>
            </ScrollView>
          </ScrollView>
        </View>

        <View
          style={[stilo.box, stilo.box2, localStyles.controlTray]}
          onTouchStart={measureGridOrigin}
          {...Platform.select({ web: { onPointerDown: measureGridOrigin } })}>
          <AircraftSelector
            options={AIRCRAFT_LIST}
            selectedId={activeAircraft.id}
            onSelect={selectAircraft}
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
                onPress={() => setActiveCategoryIdx(idx)}>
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
                onDropInZone={spawnPlacedItem}
              />
            ))}
          </View>

          <PlacedItemsTable items={squares} zones={activeAircraft.zones} />
        </View>
      </View>
    </GestureHandlerRootView>
  );
}

const localStyles = StyleSheet.create({
  controlTray: {
    justifyContent: 'flex-start',
    alignItems: 'center',
    zIndex: 50,
    overflow: 'visible',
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
    zIndex: 100,
  },
});
