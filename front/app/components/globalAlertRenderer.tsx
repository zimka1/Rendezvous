import React from "react";
import { useWebSocket } from "../context/WebSocketContext";
import { CustomAlertWithOneButton } from "./customAlert";

export default function GlobalAlertRenderer() {
  const { showConnectionAlert, reconnect, dismissConnectionAlert } = useWebSocket();

  return (
    <CustomAlertWithOneButton
      visible={showConnectionAlert}
      onClose={dismissConnectionAlert}
      onConfirm={() => {
        dismissConnectionAlert();
        reconnect();
      }}
      title="Connection lost 😔"
      message="Please check your internet connection and try again. If the issue persists, make sure your device is within a stable signal range."
      confirmText="Refresh"
    />
  );
}


