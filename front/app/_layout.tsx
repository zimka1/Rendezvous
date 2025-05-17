import { Stack } from "expo-router";
import { UserProvider } from "./context/UserContext";
import { WebSocketProvider } from "./context/WebSocketContext";
import GlobalAlertRenderer from "./components/globalAlertRenderer";
import GlobalAlertMatch from "./components/globalAlertMatch";
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Layout component serves as main layout for the app.
 * 
 * This component wraps the entire app with global context providers and UI elements, including:
 * 
 * - `UserProvider`: Provides user-related state (e.g., authentication, theme).
 * - `WebSocketProvider`: Provides WebSocket connection and messaging across the app.
 * - `GlobalAlertRenderer`: Displays global alerts triggered by the app.
 * - `GlobalAlertMatch`: Displays special match alerts or modal dialogs.
 * 
 * It also configures notification settings on app startup using Expo's Notifications API.
 * 
 * The navigation stack is configured with `expo-router`, disabling the default headers
 * and enabling a fade animation between screens.
 * 
 * @returns The root layout component wrapping all screens and global UI.
 */
export default function RootLayout() {
  useEffect(() => {
    const registerForNotifications = async () => {
      const { status } = await Notifications.requestPermissionsAsync();
      console.log("Notification permission:", status);

      if (status !== "granted") {
        alert("Permission for notifications not granted");
      }

      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.HIGH,
          sound: "default",
        });
      }
    };

    registerForNotifications();
  }, []);

  return (
    <UserProvider>
      <WebSocketProvider>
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
          <GlobalAlertMatch />
        </>
      </WebSocketProvider>
    </UserProvider>

  );
}
