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

type Props = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  cancelText?: string;
  confirmText?: string;
};

export default function CustomAlert({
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
        width: "90%",
        textAlign: "center",
        fontSize: 18,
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
});
