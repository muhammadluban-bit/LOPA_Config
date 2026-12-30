import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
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
  onEditMonument?: (id: string, nextSta: number, nextY: number) => void;
  onDeleteMonument?: (id: string) => void;
  onEditSeatRow?: (
    blockId: string,
    colIndex: number,
    nextSta: number,
    nextPitchIn: number
  ) => void;
  onDeleteSeatRow?: (blockId: string, colIndex: number) => void;
}

interface SeatTableRow {
  key: string;
  blockId: string;
  colIndex: number;
  zoneOrder: number;
  zoneLabel: string;
  rowLabel: string;
  classLabel: string;
  swatchColor: string;
  sta: number;
  yCoord: number;
  pitchIn: number;
}

export default function PlacedItemsTable({
  items,
  zones,
  onEditMonument,
  onDeleteMonument,
  onEditSeatRow,
  onDeleteSeatRow,
}: PlacedItemsTableProps) {
  const placedItems = items.filter((sq) => sq.isPlaced);

  // Inline edit state for Monuments
  const [editingMonumentId, setEditingMonumentId] = useState<string | null>(
    null
  );
  const [draftMonSta, setDraftMonSta] = useState('');
  const [draftMonY, setDraftMonY] = useState('');

  // Inline edit state for Seat rows
  const [editingSeatKey, setEditingSeatKey] = useState<string | null>(null);
  const [draftSeatSta, setDraftSeatSta] = useState('');
  const [draftSeatPitch, setDraftSeatPitch] = useState('');

  const getZone = (zoneId: string | null) =>
    zones.find((z) => z.id === zoneId);

  // Order index driven strictly by the sequence of `zones` in aircraftConfig.ts
  const zoneOrderMap = useMemo(() => {
    const map: Record<string, number> = {};
    zones.forEach((z, idx) => {
      map[z.id] = idx;
    });
    return map;
  }, [zones]);

  const getZoneOrder = (zoneId: string | null) =>
    zoneId !== null && zoneOrderMap[zoneId] !== undefined
      ? zoneOrderMap[zoneId]
      : Number.MAX_SAFE_INTEGER;

  // 1. Monuments sorted by Zone order first, then left to right
  const monuments = useMemo(
    () =>
      placedItems
        .filter((sq) => !sq.typeConfig.seatConfig)
        .sort((a, b) => {
          const zDiff =
            getZoneOrder(a.parentRectId) - getZoneOrder(b.parentRectId);
          if (zDiff !== 0) return zDiff;
          return a.xPos !== b.xPos ? a.xPos - b.xPos : a.yPos - b.yPos;
        }),
    [placedItems, zoneOrderMap]
  );

  // 2. Individual seat rows sorted by Zone order first, then left to right
  const seatRows = useMemo(() => {
    const seatBlocks = placedItems.filter((sq) =>
      Boolean(sq.typeConfig.seatConfig)
    );
    if (seatBlocks.length === 0) return [];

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
      const zoneOrder = getZoneOrder(zoneId);
      const prefix = zone?.rowPrefix ?? 'C';
      const sortedBlocks = [...zoneBlocks].sort((a, b) => a.xPos - b.xPos);

      let runningColOffset = 0;

      sortedBlocks.forEach((block) => {
        const spec = block.typeConfig.seatConfig!;
        const seatW = spec.seatWidth ?? SEAT_WIDTH;
        const defaultPitchPx = spec.defaultPitch ?? DEFAULT_PITCH;
        const customPitches = block.seatGridState?.customColumnPitchesPx ?? {};
        const cols = block.seatGridState?.cols ?? spec.initialCols ?? 1;
        const swatchColor = spec.panColor ?? block.typeConfig.color;

        let currentColLeftX = block.xPos + 2;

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
            blockId: block.id,
            colIndex: cIdx,
            zoneOrder,
            zoneLabel,
            rowLabel: `${prefix}${runningColOffset + cIdx + 1}`,
            classLabel: block.typeConfig.label,
            swatchColor,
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

    return expanded.sort((a, b) => {
      if (a.zoneOrder !== b.zoneOrder) return a.zoneOrder - b.zoneOrder;
      return a.sortX !== b.sortX ? a.sortX - b.sortX : a.sortY - b.sortY;
    });
  }, [placedItems, zones, zoneOrderMap]);

  if (placedItems.length === 0) return null;

  const startEditingMonument = (sq: PlacedItem) => {
    setEditingSeatKey(null);
    setEditingMonumentId(sq.id);
    setDraftMonSta(String(Math.round(sq.xPos / PX_PER_STA)));
    setDraftMonY(String(Math.round(sq.yPos)));
  };

  const saveMonumentEdit = (sq: PlacedItem) => {
    const parsedSta = Number(draftMonSta);
    const parsedY = Number(draftMonY);
    const nextSta = !Number.isNaN(parsedSta)
      ? parsedSta
      : Math.round(sq.xPos / PX_PER_STA);
    const nextY = !Number.isNaN(parsedY) ? parsedY : Math.round(sq.yPos);

    onEditMonument?.(sq.id, nextSta, nextY);
    setEditingMonumentId(null);
  };

  const startEditingSeat = (seatRow: SeatTableRow) => {
    setEditingMonumentId(null);
    setEditingSeatKey(seatRow.key);
    setDraftSeatSta(String(seatRow.sta));
    setDraftSeatPitch(String(seatRow.pitchIn));
  };

  const saveSeatEdit = (seatRow: SeatTableRow) => {
    const parsedSta = Number(draftSeatSta);
    const parsedPitch = Number(draftSeatPitch);
    const nextSta = !Number.isNaN(parsedSta) ? parsedSta : seatRow.sta;
    const nextPitch =
      !Number.isNaN(parsedPitch) && parsedPitch > 0
        ? parsedPitch
        : seatRow.pitchIn;

    onEditSeatRow?.(seatRow.blockId, seatRow.colIndex, nextSta, nextPitch);
    setEditingSeatKey(null);
  };

  return (
    <View style={styles.container}>
      {/* TABLE 1: MONUMENTS */}
      {monuments.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Monuments</Text>
          <View style={styles.tableWrapper}>
            <View style={[styles.row, styles.headerRow]}>
              <Text style={[styles.cell, styles.headerText, styles.colZone]}>
                Zone
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colItem]}>
                Item
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colNum]}>
                STA
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colNum]}>
                Y
              </Text>
              <Text
                style={[styles.cell, styles.headerText, styles.colActions]}
              >
                Actions
              </Text>
            </View>

            <ScrollView style={styles.bodyScroll}>
              {monuments.map((sq) => {
                const sta = Math.round(sq.xPos / PX_PER_STA);
                const yCoord = Math.round(sq.yPos);
                const isEditing = editingMonumentId === sq.id;

                return (
                  <View key={sq.id} style={styles.row}>
                    <Text
                      style={[
                        styles.cell,
                        styles.bodyText,
                        styles.zoneBadgeText,
                        styles.colZone,
                      ]}
                    >
                      {getZone(sq.parentRectId)?.label ?? '-'}
                    </Text>

                    <View style={[styles.colItem, styles.itemCell]}>
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: sq.typeConfig.color },
                        ]}
                      />
                      <Text style={styles.bodyText}>{sq.typeConfig.label}</Text>
                    </View>

                    {isEditing ? (
                      <>
                        <View style={styles.colNum}>
                          <TextInput
                            style={styles.inlineInput}
                            value={draftMonSta}
                            onChangeText={setDraftMonSta}
                            keyboardType="numeric"
                            returnKeyType="done"
                            onSubmitEditing={() => saveMonumentEdit(sq)}
                          />
                        </View>
                        <View style={styles.colNum}>
                          <TextInput
                            style={styles.inlineInput}
                            value={draftMonY}
                            onChangeText={setDraftMonY}
                            keyboardType="numeric"
                            returnKeyType="done"
                            onSubmitEditing={() => saveMonumentEdit(sq)}
                          />
                        </View>
                      </>
                    ) : (
                      <>
                        <Text
                          style={[styles.cell, styles.bodyText, styles.colNum]}
                        >
                          {sta}
                        </Text>
                        <Text
                          style={[styles.cell, styles.bodyText, styles.colNum]}
                        >
                          {yCoord}
                        </Text>
                      </>
                    )}

                    <View style={[styles.colActions, styles.actionsCell]}>
                      {isEditing ? (
                        <>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.saveBtn]}
                            onPress={() => saveMonumentEdit(sq)}
                          >
                            <Text style={styles.saveIconText}>✓</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.cancelBtn]}
                            onPress={() => setEditingMonumentId(null)}
                          >
                            <Text style={styles.iconText}>✕</Text>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.editBtn]}
                            onPress={() => startEditingMonument(sq)}
                          >
                            <Text style={styles.iconText}>✏️</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.deleteBtn]}
                            onPress={() => onDeleteMonument?.(sq.id)}
                          >
                            <Text style={styles.iconText}>🗑️</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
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
              <Text style={[styles.cell, styles.headerText, styles.colZone]}>
                Zone
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colRowId]}>
                Row
              </Text>
              <Text style={[styles.cell, styles.headerText, styles.colClass]}>
                Class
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
              <Text
                style={[styles.cell, styles.headerText, styles.colActions]}
              >
                Actions
              </Text>
            </View>

            <ScrollView style={styles.bodyScroll}>
              {seatRows.map((seatRow) => {
                const isEditing = editingSeatKey === seatRow.key;

                return (
                  <View key={seatRow.key} style={styles.row}>
                    <Text
                      style={[
                        styles.cell,
                        styles.bodyText,
                        styles.zoneBadgeText,
                        styles.colZone,
                      ]}
                    >
                      {seatRow.zoneLabel}
                    </Text>

                    <Text
                      style={[
                        styles.cell,
                        styles.bodyText,
                        styles.rowBadgeText,
                        styles.colRowId,
                      ]}
                    >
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

                    {isEditing ? (
                      <>
                        <View style={styles.colNum}>
                          <TextInput
                            style={styles.inlineInput}
                            value={draftSeatSta}
                            onChangeText={setDraftSeatSta}
                            keyboardType="numeric"
                            returnKeyType="done"
                            onSubmitEditing={() => saveSeatEdit(seatRow)}
                          />
                        </View>
                        <Text
                          style={[styles.cell, styles.bodyText, styles.colNum]}
                        >
                          {seatRow.yCoord}
                        </Text>
                        <View style={styles.colPitch}>
                          <TextInput
                            style={[
                              styles.inlineInput,
                              { alignSelf: 'flex-end' },
                            ]}
                            value={draftSeatPitch}
                            onChangeText={setDraftSeatPitch}
                            keyboardType="numeric"
                            returnKeyType="done"
                            onSubmitEditing={() => saveSeatEdit(seatRow)}
                          />
                        </View>
                      </>
                    ) : (
                      <>
                        <Text
                          style={[styles.cell, styles.bodyText, styles.colNum]}
                        >
                          {seatRow.sta}
                        </Text>
                        <Text
                          style={[styles.cell, styles.bodyText, styles.colNum]}
                        >
                          {seatRow.yCoord}
                        </Text>
                        <Text
                          style={[
                            styles.cell,
                            styles.bodyText,
                            styles.pitchText,
                            styles.colPitch,
                          ]}
                        >
                          {seatRow.pitchIn}"
                        </Text>
                      </>
                    )}

                    <View style={[styles.colActions, styles.actionsCell]}>
                      {isEditing ? (
                        <>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.saveBtn]}
                            onPress={() => saveSeatEdit(seatRow)}
                          >
                            <Text style={styles.saveIconText}>✓</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.cancelBtn]}
                            onPress={() => setEditingSeatKey(null)}
                          >
                            <Text style={styles.iconText}>✕</Text>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.editBtn]}
                            onPress={() => startEditingSeat(seatRow)}
                          >
                            <Text style={styles.iconText}>✏️</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.iconBtn, styles.deleteBtn]}
                            onPress={() =>
                              onDeleteSeatRow?.(
                                seatRow.blockId,
                                seatRow.colIndex
                              )
                            }
                          >
                            <Text style={styles.iconText}>🗑️</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '76%',
    maxWidth: 740,
    minWidth: 340,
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
    maxHeight: 450,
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
    paddingVertical: 6,
    paddingHorizontal: 10,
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
  zoneBadgeText: {
    fontWeight: '700',
    color: '#334155',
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
  inlineInput: {
    width: 48,
    height: 24,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    fontSize: 11,
    color: '#0F172A',
    textAlign: 'center',
  },
  actionsCell: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 24,
    height: 24,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  deleteBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  saveBtn: {
    backgroundColor: '#22C55E',
  },
  cancelBtn: {
    backgroundColor: '#E2E8F0',
  },
  iconText: {
    fontSize: 11,
    color: '#334155',
  },
  saveIconText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  colZone: {
    flex: 1.15,
  },
  colItem: {
    flex: 1.7,
  },
  colRowId: {
    flex: 0.85,
  },
  colClass: {
    flex: 1.15,
  },
  colNum: {
    flex: 0.85,
  },
  colPitch: {
    flex: 0.9,
    textAlign: 'right',
  },
  colActions: {
    flex: 1.1,
    textAlign: 'right',
  },
});
