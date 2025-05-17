import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  Modal,
  TouchableWithoutFeedback,
  Platform,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { themes } from "../components/colors";
import { useUser } from "../context/UserContext";

/**
 * Floating label date picker component with modal presentation for registration
 * 
 * @remarks
 * Features:
 * - Animated floating label
 * - Cross-platform date picker (iOS spinner/Android default)
 * - Modal presentation on mobile
 * - Theme support
 * - Custom date formatting
 * 
 * @example
 * <FloatingDatePicker
 *   label="Birth Date"
 *   value="1990-01-01"
 *   onChange={(formatted, raw) => console.log(formatted, raw)}
 * />
 */
const FloatingDatePicker = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (formattedDate: string, rawDate: Date) => void;
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [date, setDate] = useState(value ? new Date(value) : new Date());
  const animatedLabel = useState(new Animated.Value(value ? 1 : 0))[0];

  const { theme } = useUser();
  const currentTheme = themes[theme];

  const styles = StyleSheet.create({
    pressable: {
      paddingVertical: 4,
    },
    text: {
      fontSize: 24,
      color: currentTheme.textColor,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    modalContent: {
      backgroundColor: currentTheme.inputColor,
      padding: 16,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
    },
    input_dd: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 0,
      borderBottomRightRadius: 0,
      borderBottomLeftRadius: 20,
    },
    input_mm: {
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: "black",
    },
    input_yy: {
      width: 60,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 20,
      borderBottomRightRadius: 20,
      borderBottomLeftRadius: 0,
    },
    row: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    dateInput: {
      backgroundColor: currentTheme.inputColor,
      color: currentTheme.textColor,
      width: 40,
      paddingTop: 10,
      paddingBottom: 10,
      fontSize: 15,
      textAlign: "center",
    },
  });

  useEffect(() => {
    Animated.timing(animatedLabel, {
      toValue: isFocused || value ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isFocused, value]);

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === "android") {
      setModalVisible(false);
    }

    const currentDate = selectedDate || date;
    setDate(currentDate);

    const pad = (n: number) => (n < 10 ? `0${n}` : n);
    const formatted = `${currentDate.getFullYear()}-${pad(currentDate.getMonth() + 1)}-${pad(currentDate.getDate())}`;
    onChange(formatted, currentDate);
  };

  // extract parts from "YYYY-MM-DD"
  let year = "", month = "", day = "";
  if (value) {
    const parts = value.split("-");
    if (parts.length === 3) {
      [year, month, day] = parts;
    }
  }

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
    pointerEvents: "none",
  };

  return (
    <>
    <Pressable
  style={styles.pressable}
  onPress={() => {
    setIsFocused(true);
    setModalVisible(true);
  }}
>
  <View style={styles.row}>
    <Text style={[styles.dateInput, styles.input_dd]}>{day || "DD"}</Text>
    <Text style={[styles.dateInput, styles.input_mm]}>{month || "MM"}</Text>
    <Text style={[styles.dateInput, styles.input_yy]}>{year || "YYYY"}</Text>
  </View>
</Pressable>


      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <DateTimePicker
                value={date}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                maximumDate={new Date()}
                onChange={handleDateChange}
                textColor={currentTheme.textColor}
              />
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
};

export default FloatingDatePicker;
