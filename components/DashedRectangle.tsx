import React from 'react';
import { StyleSheet, View } from 'react-native';

interface DashedRectangleProps {
  width: number;
  height: number;
}

export default function DashedRectangle({ width, height }: DashedRectangleProps) {
  return (
    <View
      pointerEvents="none"
      style={[styles.rectangle, { width, height }]}
    />
  );
}

const styles = StyleSheet.create({
  rectangle: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    borderStyle: 'dashed',
  },
});
