import { WEBSOCKET_IP } from "../config";
import React, {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
} from "react";
import { useUser } from "../context/UserContext";

type WebSocketContextType = {
  socket: WebSocket | null;
  sendJson: (data: any) => void;
  showConnectionAlert: boolean;
  addMessageListener: (cb: (msg: any) => void) => void;
  removeMessageListener: (cb: (msg: any) => void) => void;
  dismissConnectionAlert: () => void;
  setInChat: () => void;
  setOutOfChat: () => void;
  reconnect: () => void;
  inChat: boolean;
};

const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  sendJson: () => {},
  showConnectionAlert: false,
  addMessageListener: () => {},
  removeMessageListener: () => {},
  dismissConnectionAlert: () => {},
  setInChat: () => {},
  setOutOfChat: () => {},
  reconnect: () => {},
  inChat: false,
});

export const WebSocketProvider = ({ children }: { children: React.ReactNode }) => {
  const socketRef = useRef<WebSocket | null>(null);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [showConnectionAlert, setShowConnectionAlert] = useState(false);
  const listenersRef = useRef<((msg: any) => void)[]>([]);
  const [inChat, setInChatState] = useState(false);
  const inChatRef = useRef(inChat);
  const { token, userId, isRestoring } = useUser();

  // Обновляем ref при изменении состояния
  useEffect(() => {
    inChatRef.current = inChat;
  }, [inChat]);

  const dismissConnectionAlert = () => setShowConnectionAlert(false);
  
  const setInChat = () => {
    setInChatState(true);
    inChatRef.current = true;
  };
  
  const setOutOfChat = () => {
    setInChatState(false);
    inChatRef.current = false;
  };

  useEffect(() => {
    if (isRestoring || !token) return;

    const ws = new WebSocket("ws:" + WEBSOCKET_IP);
    socketRef.current = ws;
    setSocket(ws);

    ws.onopen = () => {
      console.log("WebSocket connected");
      console.log(token);
      ws.send(JSON.stringify({ command: "login", token }));
    };

    ws.onmessage = async (event) => {
      try {
        if (inChatRef.current) {
          console.log("Ignoring message because in chat");
          return;
        }

        if (typeof event.data !== "string") {
          console.warn("Non-string message received:", event.data);
          return;
        }

        const trimmed = event.data.trim();
        if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return;

        const data = JSON.parse(trimmed);
        await handleIncomingMessage(data);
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
  }, [isRestoring, token]);

  useEffect(() => {
    if (!showConnectionAlert) return;
  
    const interval = setInterval(() => {
      console.log("[WebSocket] Trying to reconnect...");
      reconnect();
    }, 10000);
  
    return () => clearInterval(interval);
  }, [showConnectionAlert]);

  const reconnect = () => {
    if (socketRef.current) {
      console.log("[WebSocket] Closing existing socket...");
      socketRef.current.close();
    }
  
    const ws = new WebSocket("ws:" + WEBSOCKET_IP);
    socketRef.current = ws;
    setSocket(ws);
  
    ws.onopen = () => {
      console.log("[WebSocket] Reconnected");
      setShowConnectionAlert(false);
      ws.send(JSON.stringify({ command: "login", token }));
    };
  
    ws.onmessage = async (event) => {
      if (inChatRef.current) return;
      if (typeof event.data !== "string") return;
      const trimmed = event.data.trim();
      if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return;
      const data = JSON.parse(trimmed);
      await handleIncomingMessage(data);
    };
  
    ws.onerror = (err) => {
      console.error("WebSocket error during reconnect:", err);
    };
  
    ws.onclose = () => {
      console.warn("WebSocket closed after reconnect");
      setShowConnectionAlert(true);
    };
  };
  

  const sendJson = (data: any) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(data));
      console.log("WebSocket sent:", data);
    } else {
      console.warn("WebSocket not open, message not sent:", data);
    }
  };

  const addMessageListener = (cb: (msg: any) => void) => {
    listenersRef.current.push(cb);
  };

  const removeMessageListener = (cb: (msg: any) => void) => {
    listenersRef.current = listenersRef.current.filter((fn) => fn !== cb);
  };

  const handleMatchSignal = (data: any) => {
    alert("Найден матч!"); // Заменить на нормальный UI
    
  };

  const handleIncomingMessage = async (data: any) => {
    console.log("Incoming message:", data);
    if (data.command === "private_msg") {
      console.log("[Global] private_msg received (outside chat):", data);
      sendJson({
        command: "save_read_private_msg",
        user_to: data.user_to,
        user_from: data.user_from,
        message: data.message,
        hasBeenRead: 0,
        token,
      });
    }
    if (data.command === "match") {
      console.log("[Global] match signal received");

      handleMatchSignal(data);
    }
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
        setInChat,
        setOutOfChat,
        inChat,
        reconnect
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocket = () => useContext(WebSocketContext);