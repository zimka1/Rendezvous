import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Pressable,
} from "react-native";
import { LinearGradient } from 'expo-linear-gradient';


type Props = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  cancelText?: string;
  confirmText?: string;
};

/**
 * CustomAlert component
 * 
 * Features:
 * - Modal dialog with a title, message, and two buttons: Cancel and Confirm.
 * - Cancel button calls onClose, Confirm button calls onConfirm.
 * - Default texts can be overridden via props.
 * 
 * Designed for reusable alert dialogs throughout the app.
 * @returns {JSX.Element} custom alert that we made for this app. With specific colors.
 */
export function CustomAlert({
  visible,
  onClose,
  onConfirm,
  title = "Confirm action",
  message = "Are you sure you want to proceed?",
  cancelText = "Cancel",
  confirmText = "OK",
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.modalContent}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.buttons}>
            <TouchableOpacity style={styles.cancel} onPress={onClose}>
              <Text style={styles.btnText}>{cancelText}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirm} onPress={onConfirm}>
              <Text style={styles.btnText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

/**
 * CustomAlertWithOneButton component
 * 
 * Features:
 * - Modal dialog with a title, message, and a single confirm button.
 * - Confirm button calls onConfirm.
 * - Uses a LinearGradient background for the confirm button.
 * 
 * Designed for reusable alert dialogs throughout the app.
 * @returns {JSX.Element} custom alert that we made for this app. With specific colors.
 */

export function CustomAlertWithOneButton({
  visible,
  onClose,
  onConfirm,
  title = "Confirm action",
  message = "Are you sure you want to proceed?",
  confirmText = "OK",
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.modalContent}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.buttons}>
            <LinearGradient
              colors={["#F77F00", "#FF4081"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.buttonWrapper}
            >
              <TouchableOpacity style={styles.button} onPress={onConfirm}>
                <Text style={styles.buttonText}>{confirmText}</Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}


const { width } = Dimensions.get("window");

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "85%",
    padding: 16,
    backgroundColor: "#262525",
    borderRadius: 12,
    marginLeft: "auto",
    marginRight: "auto",
  },
  title: {
    fontSize: 24,
    textAlign: "center",
    color: "#fff",
    fontWeight: "bold",
    marginBottom: 20,
  },
  message: {
    width: "95%",
    textAlign: "center",
    fontSize: 14,
    color: "#ccc",
    marginBottom: 20,
    marginLeft: "auto",
    marginRight: "auto",
  },
  buttons: {
    width: "80%",
    flexDirection: "row",
    justifyContent: "space-between",
    marginLeft: "auto",
    marginRight: "auto",
  },
  cancel: {
    width: 90,
    height: 45,
    marginRight: 10,
    backgroundColor: "#444",
    borderRadius: 6,
  },
  confirm: {
    width: 90,
    height: 45,
    backgroundColor: "#FF5252",
    borderRadius: 6,
  },
  btnText: {
    color: "#fff",
    textAlign: "center",
    lineHeight: 45,
    fontWeight: "bold",
  },

  buttonWrapper: {
    width: 130,
    height: 60,
    marginLeft: 'auto',
    marginRight: 'auto',
    borderRadius: 10,
  },
  button: {
      borderRadius: 12,
      alignItems: "center",
  },
  buttonText: {
      lineHeight: 60,
      color: "white",
      fontSize: 16,
  },
});
