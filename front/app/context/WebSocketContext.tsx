import { WEBSOCKET_IP } from "../config";
import React, {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
} from "react";

// Define the shape of the context
type WebSocketContextType = {
  socket: WebSocket | null;
  sendJson: (data: any) => void;
};

// Create a context with default values
const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  sendJson: () => {},
});

// Provider component that manages WebSocket connection
export const WebSocketProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const socketRef = useRef<WebSocket | null>(null); // Keeps a reference to the WebSocket instance
  const [socket, setSocket] = useState<WebSocket | null>(null); // Stores socket in state for possible UI updates

  useEffect(() => {
    // Create a new WebSocket connection
    const ws = new WebSocket("ws:" + WEBSOCKET_IP);
    socketRef.current = ws;
    setSocket(ws); // Trigger re-renders if needed

    // WebSocket event listeners
    ws.onopen = () => {
      console.log("WebSocket connected");
    };

    ws.onmessage = (event) => {
      console.log("Message from server:", event.data);
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
      console.log("WebSocket disconnected");
    };

    // Cleanup on unmount
    return () => {
      ws.close();
    };
  }, []);

  // Helper function to send JSON data over the socket
  const sendJson = (data: any) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(data));
      console.log("Sent:", data);
    } else {
      console.warn("WebSocket not open");
    }
  };

  return (
    <WebSocketContext.Provider value={{ socket, sendJson }}>
      {children}
    </WebSocketContext.Provider>
  );
};

// Hook to access the WebSocket context
export const useWebSocket = () => useContext(WebSocketContext);
