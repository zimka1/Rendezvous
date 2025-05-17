import React from "react";
import { useWebSocket } from "../context/WebSocketContext";
import { CustomAlertWithOneButton } from "./customAlert";

/**
 * GlobalAlertMatch component for match notifications
 * 
 * Displays a modal alert when a new match occurs, based on WebSocket context state.
 * Allows the user to dismiss the alert by confirming.
 * Uses CustomAlertWithOneButton for the alert UI.
 */

export default function GlobalAlertRenderer() {
  const { showMatchAlert, dismissMatchAlert } = useWebSocket();

  return (
    <CustomAlertWithOneButton
      visible={showMatchAlert}
      onClose={() => {}}
      onConfirm={() => {dismissMatchAlert()}}
      title="There is a match! 😎"
      message="You can see your match in the messages"
      confirmText="Ok"
    />
  );
}


