import React from 'react';
import { StyleSheet, View } from 'react-native';

interface DashedRectangleProps {
  width: number;
  height: number;
  isHighlighted?: boolean;
  highlightColor?: string;
}

export default function DashedRectangle({
  width,
  height,
  isHighlighted = false,
  highlightColor = '#0052CC',
}: DashedRectangleProps) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.rectangle,
        { width, height },
        isHighlighted && {
          borderColor: highlightColor,
          borderWidth: 2,
          backgroundColor: `${highlightColor}24`, // '24' = ~14% opacity (use '33' for 20%)
        },
      ]}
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
