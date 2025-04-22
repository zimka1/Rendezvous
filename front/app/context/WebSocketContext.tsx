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
  addMessageListener: (cb: (msg: any) => void) => void;
  removeMessageListener: (cb: (msg: any) => void) => void;
};

const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  sendJson: () => {},
  addMessageListener: () => {},
  removeMessageListener: () => {},
});

// Provider component that manages WebSocket connection
export const WebSocketProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const socketRef = useRef<WebSocket | null>(null); // Keeps a reference to the WebSocket instance
  const [socket, setSocket] = useState<WebSocket | null>(null); // Stores socket in state for possible UI updates

  const listenersRef = useRef<((msg: any) => void)[]>([]);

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
      try {
        const raw = event.data;
    
        if (typeof raw !== "string") {
          console.warn("Non-string message received:", raw);
          return;
        }
    
        const trimmed = raw.trim();
    
        if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
          console.warn("Skipped non-JSON message:", trimmed);
          return;
        }
    
        const data = JSON.parse(trimmed);
        listenersRef.current.forEach((cb) => cb(data));
      } catch (e) {
        console.error("Invalid WebSocket message", e);
      }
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

  const addMessageListener = (cb: (msg: any) => void) => {
    listenersRef.current.push(cb);
  };

  const removeMessageListener = (cb: (msg: any) => void) => {
    listenersRef.current = listenersRef.current.filter((fn) => fn !== cb);
  };


  return (
    <WebSocketContext.Provider value={{ socket, sendJson, addMessageListener, removeMessageListener }}>
      {children}
    </WebSocketContext.Provider>
  );
};

// Hook to access the WebSocket context
export const useWebSocket = () => useContext(WebSocketContext);
