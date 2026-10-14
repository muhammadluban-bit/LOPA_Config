import { Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions, ScrollView, Platform } from 'react-native'
import React, { useEffect, useState, useMemo, useRef } from 'react'
import {smia} from '../styles/styles.new';
import Grid from '../components/Grid';

export default function New() {
  const {width} = useWindowDimensions();
  const isMobile = width < 768;
  const stilo = smia(isMobile); 

  const BASE_GRID_UNIT = 1;
  const DESKTOP_COLS = 3001; 
  const DESKTOP_ROWS = 291;
  const RULER_HEIGHT = 30; 

  const [zoom, setZoom] = useState<number>(1);
  const [isHandToolActive, setIsHandToolActive] = useState<boolean>(false);

  // References to your exact original ScrollView targets
  const verticalScrollRef = useRef<ScrollView>(null);
  const horizontalScrollRef = useRef<ScrollView>(null);

  // Remembers real-time track layout positions
  const scrollPosition = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, scrollX: 0, scrollY: 0 });

  const zoomIn = () => setZoom(z => Math.min(z * 1.2, 5));
  const zoomOut = () => setZoom(z => Math.max(z / 1.2, 0.2));
  const handleReset = () => setZoom(1);

  const currentGridUnit = useMemo(() => BASE_GRID_UNIT * zoom, [zoom]);

  const canvasWidth = useMemo(() => {
    const baseCols = isMobile ? DESKTOP_ROWS : DESKTOP_COLS;
    const gridPx = baseCols * currentGridUnit;
    return isMobile ? gridPx + (RULER_HEIGHT * zoom) : gridPx;
  }, [isMobile, currentGridUnit, zoom]);

  const canvasHeight = useMemo(() => {
    const baseRows = isMobile ? DESKTOP_COLS : DESKTOP_ROWS;
    const gridPx = baseRows * currentGridUnit;
    return isMobile ? gridPx : gridPx + (RULER_HEIGHT * zoom);
  }, [isMobile, currentGridUnit, zoom]);

  // UNIFIED POINTER DRAGS (Bypasses PanResponder to defeat ScrollView event stealing)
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
    
    // Calculate difference vector from anchor down click
    const deltaX = e.clientX - dragStart.current.x;
    const deltaY = e.clientY - dragStart.current.y;

    const targetX = dragStart.current.scrollX - deltaX;
    const targetY = dragStart.current.scrollY - deltaY;

    // Directly move your scroll blocks manually
    horizontalScrollRef.current?.scrollTo({ x: targetX, animated: false });
    verticalScrollRef.current?.scrollTo({ y: targetY, animated: false });
  };

  const handleMouseUpOrLeave = () => {
    isDragging.current = false;
  };

  const handleWebWheel = (e: any) => {
    if (!isHandToolActive && Platform.OS === 'web') {
      const nextY = scrollPosition.current.y + e.deltaY;
      const nextX = scrollPosition.current.x + e.deltaX;
      verticalScrollRef.current?.scrollTo({ y: nextY, animated: false });
      horizontalScrollRef.current?.scrollTo({ x: nextX, animated: false });
    }
  };

  return (
    <View style={stilo.container}>
        <View style={stilo.header}>
          <View style={stilo.navLinksContainer}>
            <View style={stilo.logoPlaceholder}></View>
            <TouchableOpacity style={stilo.navLink}><Text style={stilo.navLinkText}>Home</Text></TouchableOpacity>
            <TouchableOpacity style={stilo.navLink}><Text style={stilo.navLinkText}>About</Text></TouchableOpacity>
            <TouchableOpacity style={stilo.navLink}><Text style={stilo.navLinkText}>Explore</Text></TouchableOpacity>
            <TouchableOpacity style={stilo.navLink}><Text style={stilo.navLinkText}>Configure</Text></TouchableOpacity>       
          </View>
        </View> 

        <View style={[stilo.box, stilo.box1, { overflow: 'hidden' }]}>
          <Text>smia.box1</Text>
          <View style={stilo.controls}> 
            <Pressable 
              style={[stilo.button, isHandToolActive && { backgroundColor: '#083972' }]} 
              onPress={() => setIsHandToolActive(!isHandToolActive)}
            >
              <Text style={[stilo.buttonText, isHandToolActive && { color: '#fff' }]}>
                {isHandToolActive ? '✋ Panning' : '✋'}
              </Text>
            </Pressable>

            <Pressable style={stilo.button} onPress={zoomIn}><Text style={stilo.buttonText}>+</Text></Pressable>
            <Pressable style={stilo.button} onPress={zoomOut}><Text style={stilo.buttonText}>-</Text></Pressable>
            <Pressable style={stilo.button} onPress={handleReset}><Text style={stilo.buttonText}>Reset</Text></Pressable>
          </View>
          
          <ScrollView 
            ref={verticalScrollRef}
            style={stilo.verticalScroll} 
            contentContainerStyle={stilo.scrollContent}
            scrollEnabled={!isHandToolActive} 
            onScroll={(e) => { scrollPosition.current.y = e.nativeEvent.contentOffset.y; }}
            scrollEventThrottle={16}
          >
            <ScrollView 
              ref={horizontalScrollRef}
              horizontal={true} 
              style={stilo.horizontalScroll}
              contentContainerStyle={stilo.scrollContent}
              scrollEnabled={!isHandToolActive} 
              onScroll={(e) => { scrollPosition.current.x = e.nativeEvent.contentOffset.x; }}
              scrollEventThrottle={16}
            >
              {/* Direct Native Event listeners injected onto web wrapper surface */}
              <View 
                {...Platform.select({
                  web: {
                    onMouseDown: handleMouseDown,
                    onMouseMove: handleMouseMove,
                    onMouseUp: handleMouseUpOrLeave,
                    onMouseLeave: handleMouseUpOrLeave,
                    onWheel: handleWebWheel,
                  }
                })}
                style={{ 
                  width: canvasWidth, 
                  height: canvasHeight, 
                  cursor: isHandToolActive ? (isDragging.current ? 'grabbing' : 'grab') : 'default',
                  userSelect: isHandToolActive ? 'none' : 'auto' // Prevents highlighting grids while panning
                }}
              >
                <Grid 
                  isMobile={isMobile} 
                  rulerHeight={RULER_HEIGHT} 
                  width={canvasWidth} 
                  height={canvasHeight} 
                  zoom={zoom} 
                />
              </View>
            </ScrollView>
          </ScrollView>
        </View>
        
        <View style={[stilo.box, stilo.box2]}>
          <Text>smia/stilo.box2</Text>
        </View>
    </View>
  )
}
