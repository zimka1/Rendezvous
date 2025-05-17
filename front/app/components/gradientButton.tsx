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

/**
 * `GradientButton` is a customizable button component with a linear gradient background.
 * It accepts a title, press handler, and optional styling for both the text and the container.
 * 
 * The button uses `expo-linear-gradient` for visual styling and centers its content by default.
 * 
 * @component
 * 
 * @param {string} title - The label text displayed on the button.
 * @param {() => void} onPress - Callback function triggered when the button is pressed.
 * @param {number} [width] - Optional custom width for the button.
 * @param {number} [height] - Optional custom height for the button.
 * @param {TextStyle} [textStyle] - Optional custom style for the button's text.
 * @param {ViewStyle} [containerStyle] - Optional custom style for the gradient container.
 * 
 * @example
 * ```tsx
 * <GradientButton
 *   title="Scan QR"
 *   onPress={() => console.log('Pressed')}
 *   width={200}
 *   height={50}
 * />
 * ```
 */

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
