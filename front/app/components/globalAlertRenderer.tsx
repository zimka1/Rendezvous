import React from "react";
import { useWebSocket } from "../context/WebSocketContext";
import { CustomAlertWithOneButton } from "./customAlert";

/**
 * GlobalAlertRenderer component
 * 
 * Listens to WebSocket connection status and displays a modal alert 
 * if the connection is lost. Provides a button to retry the connection.
 * 
 * Uses the WebSocketContext to get connection state and actions.
 * Wraps the alert UI inside CustomAlertWithOneButton component.
 */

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


