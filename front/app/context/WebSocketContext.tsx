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
  const isWaitingReconnectRef = useRef(false); // 🧠 используем для "паузы"
  const { token, isRestoring } = useUser();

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

  const connectWebSocket = () => {
    const ws = new WebSocket("ws:" + WEBSOCKET_IP);
    socketRef.current = ws;
    setSocket(ws);

    ws.onopen = () => {
      console.log("[WebSocket] Connected");
      isWaitingReconnectRef.current = false;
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
      console.error("WebSocket error:", err);
    };

    ws.onclose = () => {
      console.warn("[WebSocket] Disconnected");
      if (!isWaitingReconnectRef.current) {
        setShowConnectionAlert(true);
      }
    };
  };

  useEffect(() => {
    if (isRestoring || !token) return;
    connectWebSocket();
  }, [isRestoring, token]);

  const reconnect = () => {
    if (socketRef.current) {
      socketRef.current.close();
    }

    isWaitingReconnectRef.current = true;

    connectWebSocket();

    setTimeout(() => {
      const ready = socketRef.current?.readyState;
      if (ready !== WebSocket.OPEN) {
        console.warn("[WebSocket] Still disconnected after 10s");
        setShowConnectionAlert(true);
        isWaitingReconnectRef.current = false;
      }
    }, 10000);
  };

  const sendJson = (data: any) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(data));
      console.log("[WebSocket] Sent:", data);
    } else {
      console.warn("[WebSocket] Not open:", data);
    }
  };

  const addMessageListener = (cb: (msg: any) => void) => {
    listenersRef.current.push(cb);
  };

  const removeMessageListener = (cb: (msg: any) => void) => {
    listenersRef.current = listenersRef.current.filter((fn) => fn !== cb);
  };

  const handleMatchSignal = (data: any) => {
    alert("Найден матч!");
  };

  const handleIncomingMessage = async (data: any) => {
    console.log("[WebSocket] Message:", data);
    if (data.command === "private_msg") {
      sendJson({
        command: "save_read_private_msg",
        user_to: data.user_to,
        user_from: data.user_from,
        message: data.message,
        hasBeenRead: 0,
        token,
      });
    } else if (data.command === "match") {
      handleMatchSignal(data);
    }
    listenersRef.current.forEach((cb) => cb(data));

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
        reconnect,
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocket = () => useContext(WebSocketContext);
