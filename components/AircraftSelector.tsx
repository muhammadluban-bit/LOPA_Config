import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export interface AircraftOption {
  id: string;
  name: string;
}

interface AircraftSelectorProps {
  options: AircraftOption[];
  selectedId: string;
  onSelect: (aircraftId: string) => void;
}

export default function AircraftSelector({
  options,
  selectedId,
  onSelect,
}: AircraftSelectorProps) {
  const [isOpen, setIsOpen] = useState(false); //track whether dropdown is open (true)
  const selectedLabel =
    options.find((opt) => opt.id === selectedId)?.name ?? 'Select Aircraft';

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity  //Menu click and unclick
        style={styles.trigger}
        onPress={() => setIsOpen((prev) => !prev)}
        activeOpacity={0.8}>
        <Text style={styles.triggerText}>{selectedLabel}</Text>
        <Text style={styles.chevron}>{isOpen ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {isOpen && (
        <View style={styles.menu}>
          {options.map((option) => {
            const isSelected = option.id === selectedId;
            return (
              <TouchableOpacity  //Menu dropdown options
                key={option.id}
                style={[styles.menuItem, isSelected && styles.menuItemActive]}
                onPress={() => {
                  onSelect(option.id);
                  setIsOpen(false);
                }}>
                <Text
                  style={[
                    styles.menuItemText,
                    isSelected && styles.menuItemTextActive,
                  ]}>
                  {option.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: 240,
    zIndex: 1000,
    marginBottom: 10,
  },
  trigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  triggerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1D20',
  },
  chevron: {
    fontSize: 11,
    color: '#64748B',
  },
  menu: {
    position: 'absolute',
    top: 42,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 6,
  },
  menuItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuItemActive: {
    backgroundColor: '#EFF6FF',
  },
  menuItemText: {
    fontSize: 13,
    color: '#334155',
  },
  menuItemTextActive: {
    fontWeight: '700',
    color: '#0052CC',
  },
});
