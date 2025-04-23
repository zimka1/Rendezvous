// components/GradientButton.tsx
import React from 'react'
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'

interface GradientButtonProps {
  title: string
  onPress: () => void
  style?: ViewStyle
  textStyle?: TextStyle
}

export default function GradientButton({
  title,
  onPress,
  style,
}: GradientButtonProps) {
  return (
    <LinearGradient
      colors={['#F77F00', '#FF4081']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.gradient, style]}
    >
      <TouchableOpacity onPress={onPress} style={styles.touchable}>
        <Text style={[styles.text]}>{title}</Text>
      </TouchableOpacity>
    </LinearGradient>
  )
}

const styles = StyleSheet.create({
  gradient: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  touchable: {
    paddingVertical: 18,
    paddingHorizontal: 30,
    alignItems: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 16,
  },
})
