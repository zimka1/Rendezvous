import { Stack } from "expo-router";
import { UserProvider } from "./context/UserContext";
import { WebSocketProvider } from "./context/WebSocketContext";

export default function RootLayout() {
  return (
    <WebSocketProvider>
      <UserProvider>
        <Stack
          screenOptions={{
            headerShown: false,            
            animation: "fade_from_bottom",  
            gestureEnabled: true, 
            contentStyle: { backgroundColor: "#111" }, 
          }}
        />
      </UserProvider>
    </WebSocketProvider>
  );
}
