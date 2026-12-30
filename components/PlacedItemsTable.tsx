import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PlacedItem, ZoneRect } from '../types/lopa';
import { PX_PER_STA } from '../utils/layoutMath';
import {
  DEFAULT_PITCH,
  SEAT_WIDTH,
  getVisualGap,
} from './ManualSpacingContainer';

interface PlacedItemsTableProps {
  items: PlacedItem[];
  zones: ZoneRect[];
}

interface SeatTableRow {
  key: string;
  rowLabel: string;
  classLabel: string;
  swatchColor: string;
  zoneLabel: string;
  sta: number;
  yCoord: number;
  pitchIn: number;
}

export default function PlacedItemsTable({
  items,
  zones,
}: PlacedItemsTableProps) {
  const placedItems = items.filter((sq) => sq.isPlaced);
  if (placedItems.length === 0) return null;

  const getZone = (zoneId: string | null) =>
    zones.find((z) => z.id === zoneId);

  // 1. Monuments sorted strictly left to right
  const monuments = useMemo(
    () =>
      placedItems
        .filter((sq) => !sq.typeConfig.seatConfig)
        .sort((a, b) => a.xPos - b.xPos),
    [placedItems]
  );

  // 2. Individual seat rows expanded & sorted strictly left to right
  const seatRows = useMemo(() => {
    const seatBlocks = placedItems.filter((sq) =>
      Boolean(sq.typeConfig.seatConfig)
    );
    if (seatBlocks.length === 0) return [];

    // Group by zone first so continuous row numbering (C1, C2...) matches LopaCanvas
    const blocksByZone: Record<string, PlacedItem[]> = {};
    seatBlocks.forEach((sq) => {
      const zKey = sq.parentRectId ?? 'unassigned';
      if (!blocksByZone[zKey]) blocksByZone[zKey] = [];
      blocksByZone[zKey].push(sq);
    });

    const expanded: Array<SeatTableRow & { sortX: number; sortY: number }> = [];

    Object.entries(blocksByZone).forEach(([zoneId, zoneBlocks]) => {
      const zone = getZone(zoneId);
      const zoneLabel = zone?.label ?? '-';
      const prefix = zone?.rowPrefix ?? 'C';
      const sortedBlocks = [...zoneBlocks].sort((a, b) => a.xPos - b.xPos);

      let runningColOffset = 0;

      sortedBlocks.forEach((block) => {
        const spec = block.typeConfig.seatConfig!;
        const seatW = spec.seatWidth ?? SEAT_WIDTH;
        const defaultPitchPx = spec.defaultPitch ?? DEFAULT_PITCH;
        const customPitches = block.seatGridState?.customColumnPitchesPx ?? {};
        const cols =
          block.seatGridState?.cols ?? spec.initialCols ?? 1;
        const swatchColor =
          spec.panColor ?? block.typeConfig.color;

        let currentColLeftX = block.xPos + 2; // +1px border +1px padding

        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const pitchPx = customPitches[cIdx] ?? defaultPitchPx;
          if (cIdx > 0) {
            currentColLeftX += getVisualGap(pitchPx, seatW);
          }

          const pitchIn = Math.round((pitchPx / PX_PER_STA) * 10) / 10;
          const sta = Math.round(currentColLeftX / PX_PER_STA);
          const yCoord = Math.round(block.yPos);

          expanded.push({
            key: `${block.id}-col-${cIdx}`,
            rowLabel: `${prefix}${runningColOffset + cIdx + 1}`,
            classLabel: block.typeConfig.label,
            swatchColor,
            zoneLabel,
            sta,
            yCoord,
            pitchIn,
            sortX: currentColLeftX,
            sortY: block.yPos,
          });

          currentColLeftX += seatW;
        }

        runningColOffset += cols;
      });
    });

    // Sort all seat rows left-to-right across the fuselage (and top-to-bottom on ties)
    return expanded.sort((a, b) =>
      a.sortX !== b.sortX ? a.sortX - b.sortX : a.sortY - b.sortY
    );
  }, [placedItems, zones]);

  return (
    <View style={styles.container}>
      {/* TABLE 1: MONUMENTS */}
      {monuments.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Monuments</Text>
          <View style={styles.tableWrapper}>
            <View style={[styles.row, styles.headerRow]}>
              <Text style={[styles.cell, styles.headerText, styles.colItem]}>
                Item
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colZone]}>
                Zone
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colNum]}>
                STA
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colNum]}>
                Y
              </Text>
            </View>

            <ScrollView style={styles.bodyScroll}>
              {monuments.map((sq) => {
                const sta = Math.round(sq.xPos / PX_PER_STA);
                const yCoord = Math.round(sq.yPos);

                return (
                  <View key={sq.id} style={styles.row}>
                    <View style={[styles.colItem, styles.itemCell]}>
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: sq.typeConfig.color },
                        ]}
                      />
                      <Text style={styles.bodyText}>{sq.typeConfig.label}</Text>
                    </View>
                    <Text
                      style={[styles.cell, styles.bodyText, styles.colZone]}>
                      {getZone(sq.parentRectId)?.label ?? '-'}
                    </Text>
                    <Text style={[styles.cell, styles.bodyText, styles.colNum]}>
                      {sta}
                    </Text>
                    <Text style={[styles.cell, styles.bodyText, styles.colNum]}>
                      {yCoord}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}

      {/* TABLE 2: SEATS */}
      {seatRows.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Seats</Text>
          <View style={styles.tableWrapper}>
            <View style={[styles.row, styles.headerRow]}>
              <Text style={[styles.cell, styles.headerText, styles.colRowId]}>
                Row
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colClass]}>
                Class
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colZone]}>
                Zone
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colNum]}>
                STA
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colNum]}>
                Y
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colPitch]}>
                Pitch
              </Text>
            </View>

            <ScrollView style={styles.bodyScroll}>
              {seatRows.map((seatRow) => (
                <View key={seatRow.key} style={styles.row}>
                  <Text
                    style={[
                      styles.cell,
                      styles.bodyText,
                      styles.rowBadgeText,
                      styles.colRowId,
                    ]}>
                    {seatRow.rowLabel}
                  </Text>
                  <View style={[styles.colClass, styles.itemCell]}>
                    <View
                      style={[
                        styles.swatch,
                        { backgroundColor: seatRow.swatchColor },
                      ]}
                    />
                    <Text style={styles.bodyText}>{seatRow.classLabel}</Text>
                  </View>
                  <Text style={[styles.cell, styles.bodyText, styles.colZone]}>
                    {seatRow.zoneLabel}
                  </Text>
                  <Text style={[styles.cell, styles.bodyText, styles.colNum]}>
                    {seatRow.sta}
                  </Text>
                  <Text style={[styles.cell, styles.bodyText, styles.colNum]}>
                    {seatRow.yCoord}
                  </Text>
                  <Text
                    style={[
                      styles.cell,
                      styles.bodyText,
                      styles.pitchText,
                      styles.colPitch,
                    ]}>
                    {seatRow.pitchIn}"
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '72%',
    maxWidth: 680,
    minWidth: 320,
    alignSelf: 'center',
    marginTop: 14,
    gap: 14,
  },

  sectionBlock: {
    width: '100%',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
    paddingLeft: 2,
  },
   tableWrapper: {
    width: '100%',
    maxHeight: 300, // <-- Increase this value (or remove it to show all rows without an inner scrollbar)
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    overflow: 'hidden',
  },

  bodyScroll: {
    flexGrow: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  headerRow: {
    backgroundColor: '#F1F5F9',
  },
  cell: {
    fontSize: 12,
  },
  headerText: {
    fontWeight: '700',
    color: '#334155',
  },
  bodyText: {
    color: '#1E293B',
  },
  rowBadgeText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  pitchText: {
    fontWeight: '600',
    color: '#0369A1',
  },
  itemCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  colItem: {
    flex: 2,
  },
  colRowId: {
    flex: 1,
  },
  colClass: {
    flex: 1.4,
  },
  colZone: {
    flex: 1.4,
  },
  colNum: {
    flex: 0.9,
  },
  colPitch: {
    flex: 1.1,
    textAlign: 'right',
  },
});
