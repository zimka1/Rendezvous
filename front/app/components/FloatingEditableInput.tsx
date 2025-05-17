import React, { useEffect, useRef, useState } from "react";
import {
  View,
  TextInput,
  Animated,
  StyleSheet,
  TextInputProps
} from "react-native";
import { themes } from "../components/colors";
import { useUser } from "../context/UserContext";


/**
 * Floating label text input component with animations
 * 
 * @remarks
 * Features:
 * - Animated floating label that moves up when focused or has value
 * - Theme support (adapts to light/dark mode)
 * - Customizable through standard TextInput props
 * - Forward ref to underlying TextInput
 * 
 * @example
 * <FloatingInput
 *   label="Email"
 *   value={email}
 *   onChangeText={setEmail}
 *   keyboardType="email-address"
 *   autoCapitalize="none"
 * />
 */

const FloatingInput = React.forwardRef<TextInput, TextInputProps & {
  label: string;
}>(({ label, value, onChangeText, ...props }, ref) => {
  const [isFocused, setIsFocused] = useState(false);
  const animatedLabel = useRef(new Animated.Value(value ? 1 : 0)).current;
  const { theme } = useUser();
  

  const currentTheme = themes[theme];

  const styles = StyleSheet.create({
    inputWrapper: {
      width: "100%",
      borderWidth: 1,
      borderColor: "#444",
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingTop: 24,
      paddingBottom: 8,
      marginBottom: 16,
      backgroundColor: currentTheme.inputColor,
      position: "relative",
    },
    input: {
      fontSize: 24,
      color: currentTheme.textColor,
      padding: 0,
    },
  });


  useEffect(() => {
    Animated.timing(animatedLabel, {
      toValue: isFocused || value ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isFocused, value]);

  const labelStyle = {
    position: "absolute",
    left: 16,
    top: animatedLabel.interpolate({
      inputRange: [0, 1],
      outputRange: [18, 6],
    }),
    fontSize: animatedLabel.interpolate({
      inputRange: [0, 1],
      outputRange: [20, 16],
    }),
    color: "#888",
  };

  return (
    <View style={styles.inputWrapper}>
      <Animated.Text style={labelStyle} pointerEvents="none">
        {label}
      </Animated.Text>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        {...props}
      />
    </View>
  );
});

export default FloatingInput;
