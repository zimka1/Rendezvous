import { Stack } from "expo-router";
import { UserProvider } from "./context/UserContext";
import { WebSocketProvider } from "./context/WebSocketContext";
import GlobalAlertRenderer from "./components/globalAlertRenderer";

export default function RootLayout() {
  return (
    <WebSocketProvider>
      <UserProvider>
        <>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "fade_from_bottom",
              gestureEnabled: true,
              contentStyle: { backgroundColor: "#111" },
            }}
          />
          <GlobalAlertRenderer />
        </>
      </UserProvider>
    </WebSocketProvider>
  );
}
