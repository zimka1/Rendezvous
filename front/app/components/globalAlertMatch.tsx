import React from "react";
import { useWebSocket } from "../context/WebSocketContext";
import { CustomAlertWithOneButton } from "./customAlert";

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


