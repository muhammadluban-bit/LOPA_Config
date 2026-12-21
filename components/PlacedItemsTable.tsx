import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PlacedItem, ZoneRect } from '../types/lopa';
import { PX_PER_STA } from '../utils/layoutMath';

interface PlacedItemsTableProps {
  items: PlacedItem[];
  zones: ZoneRect[];
}

export default function PlacedItemsTable({
  items,
  zones,
}: PlacedItemsTableProps) {
  const placedItems = items.filter((sq) => sq.isPlaced);
  if (placedItems.length === 0) return null;

  const getZoneLabel = (zoneId: string | null) =>
    zones.find((z) => z.id === zoneId)?.label ?? '-';

  return (
    <View style={styles.tableWrapper}>
      <View style={[styles.row, styles.headerRow]}>
        <Text style={[styles.cell, styles.headerText, styles.colItem]}>
          Item
        </Text>
        <Text style={[styles.cell, styles.headerText, styles.colZone]}>
          Zone
        </Text>
        <Text style={[styles.cell, styles.headerText, styles.colNum]}>STA</Text>
        <Text style={[styles.cell, styles.headerText, styles.colNum]}>Y</Text>
        <Text style={[styles.cell, styles.headerText, styles.colSize]}>
          Size (W×H)
        </Text>
      </View>

      <ScrollView style={styles.bodyScroll}>
        {placedItems.map((sq) => {
          const sta = Math.round(sq.xPos / PX_PER_STA);
          const yCoord = Math.round(sq.yPos);

          return (
            <View key={sq.id} style={styles.row}>
              <View style={[styles.cell, styles.colItem, styles.itemCell]}>
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: sq.typeConfig.color },
                  ]}
                />
                <Text style={styles.bodyText}>{sq.typeConfig.label}</Text>
              </View>
              <Text style={[styles.cell, styles.bodyText, styles.colZone]}>
                {getZoneLabel(sq.parentRectId)}
              </Text>
              <Text style={[styles.cell, styles.bodyText, styles.colNum]}>
                {sta}
              </Text>
              <Text style={[styles.cell, styles.bodyText, styles.colNum]}>
                {yCoord}
              </Text>
              <Text style={[styles.cell, styles.bodyText, styles.colSize]}>
                {sq.typeConfig.width}×{sq.typeConfig.height}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tableWrapper: {
    width: '94%',
    maxHeight: 160,
    marginTop: 16,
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
  itemCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  colItem: {
    flex: 2,
  },
  colZone: {
    flex: 1.5,
  },
  colNum: {
    flex: 1,
  },
  colSize: {
    flex: 1.5,
  },
});
