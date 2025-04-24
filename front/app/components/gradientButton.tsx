// components/GradientButton.tsx
import React from 'react'
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  TextStyle,
  ViewStyle,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'

interface GradientButtonProps {
  title: string
  onPress: () => void
  width?: number      // optional button width
  height?: number     // optional button height
  textStyle?: TextStyle
  containerStyle?: ViewStyle
}

export default function GradientButton({
  title,
  onPress,
  width,
  height,
  textStyle,
  containerStyle,
}: GradientButtonProps) {
  return (
    <LinearGradient
      colors={['#F77F00', '#FF4081']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.gradient,
        width  !== undefined && { width },
        height !== undefined && { height },
        containerStyle,
      ]}
    >
      <TouchableOpacity
        onPress={onPress}
        style={styles.touchable}
        activeOpacity={0.8}
      >
        <Text style={[styles.text, textStyle]}>{title}</Text>
      </TouchableOpacity>
    </LinearGradient>
  )
}

const styles = StyleSheet.create({
  gradient: {
    alignSelf: 'center',    // always center in parent
    borderRadius: 10,
    overflow: 'hidden',
  },
  touchable: {
    flex: 1,                // fill the gradient box
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 19,
  },
})
