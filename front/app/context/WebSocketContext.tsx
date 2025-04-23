import { WEBSOCKET_IP } from "../config";
import React, {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
} from "react";

type WebSocketContextType = {
  socket: WebSocket | null;
  sendJson: (data: any) => void;
  addMessageListener: (cb: (msg: any) => void) => void;
  removeMessageListener: (cb: (msg: any) => void) => void;
  showConnectionAlert: boolean;
  dismissConnectionAlert: () => void;
};

const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  sendJson: () => {},
  addMessageListener: () => {},
  removeMessageListener: () => {},
  showConnectionAlert: false,
  dismissConnectionAlert: () => {},
});

export const WebSocketProvider = ({ children }: { children: React.ReactNode }) => {
  const socketRef = useRef<WebSocket | null>(null);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const listenersRef = useRef<((msg: any) => void)[]>([]);
  const [showConnectionAlert, setShowConnectionAlert] = useState(false);

  const dismissConnectionAlert = () => setShowConnectionAlert(false);

  useEffect(() => {
    const ws = new WebSocket("ws:" + WEBSOCKET_IP);
    socketRef.current = ws;
    setSocket(ws);

    ws.onopen = () => {
      console.log("WebSocket connected");
    };

    ws.onmessage = (event) => {
      try {
        const raw = event.data;
        if (typeof raw !== "string") return;
        const trimmed = raw.trim();
        if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return;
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
      setShowConnectionAlert(true);
    };

    return () => {
      ws.close();
    };
  }, []);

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
    <WebSocketContext.Provider
      value={{
        socket,
        sendJson,
        addMessageListener,
        removeMessageListener,
        showConnectionAlert,
        dismissConnectionAlert,
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocket = () => useContext(WebSocketContext);
