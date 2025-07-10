import { WEBSOCKET_IP } from "../config";
import React, {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
} from "react";
import { useUser } from "../context/UserContext";
import { AppState, AppStateStatus } from "react-native";
import { CustomAlertWithOneButton } from "../components/customAlert";


type WebSocketContextType = {
  socket: WebSocket | null;
  sendJson: (data: any) => void;
  showConnectionAlert: boolean;
  showMatchAlert: boolean;
  addMessageListener: (cb: (msg: any) => void) => void;
  removeMessageListener: (cb: (msg: any) => void) => void;
  dismissMatchAlert: () => void;
  dismissConnectionAlert: () => void;
  setInChat: () => void;
  setOutOfChat: () => void;
  reconnect: () => void;
  disconnect: () => void;
  inChat: boolean;
  isSocketOpen: boolean;
};


const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  sendJson: () => {},
  showConnectionAlert: false,
  showMatchAlert: false,
  addMessageListener: () => {},
  removeMessageListener: () => {},
  dismissMatchAlert: () => {},
  dismissConnectionAlert: () => {},
  setInChat: () => {},
  setOutOfChat: () => {},
  reconnect: () => {},
  disconnect: () => {},
  inChat: false,
  isSocketOpen: false,
});

/**
 * WebSocket context provider component
 * 
 * @remarks
 * Manages WebSocket connection lifecycle including:
 * - Automatic reconnection attempts
 * - App state awareness (background/foreground)
 * - Connection status alerts
 * - Message routing
 * - Match notifications
 * 
 * @param children - React children components
 */
export const WebSocketProvider = ({ children }: { children: React.ReactNode }) => {
  const socketRef = useRef<WebSocket | null>(null);
  const [isSocketOpen, setIsSocketOpen] = useState(false);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [showConnectionAlert, setShowConnectionAlert] = useState(false);
  const [showMatchAlert, setShowMatchAlert] = useState(false);
  const listenersRef = useRef<((msg: any) => void)[]>([]);
  const [inChat, setInChatState] = useState(false);
  const inChatRef = useRef(inChat);
  const isWaitingReconnectRef = useRef(false);
  const isManualReconnectRef = useRef(false);
  const { token, isRestoring, isOnline, setIsOnline, isOnSettingsScreen } = useUser();
  const isManualDisconnectRef = useRef(false);
  const alertShownRef = useRef(false)
  
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);


  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const [appState, setAppState] = useState(AppState.currentState);
  const isOnSettingsScreenRef = useRef(isOnSettingsScreen);

  useEffect(() => {
    console.log("Felt the setting from websocket")
    isOnSettingsScreenRef.current = isOnSettingsScreen;
  }, [isOnSettingsScreen]);

  useEffect(() => {
    inChatRef.current = inChat;
  }, [inChat]);

  const dismissMatchAlert = () => setShowMatchAlert(false);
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
    console.log("[WebSocket] Connecting...");
    const ws = new WebSocket("ws:" + WEBSOCKET_IP);
    socketRef.current = ws;
    setSocket(ws);

    ws.onopen = () => {
      console.log("[WebSocket] Connected");
      isWaitingReconnectRef.current = false;
      isManualReconnectRef.current = false;
      setIsOnline(true);
      console.log("Online")
      setShowConnectionAlert(false);
      setIsSocketOpen(true);
      console.log("Send")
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
      if (isManualReconnectRef.current) {
        console.warn("[WebSocket] Silent error during manual reconnect");
        return;
      }
      console.error("WebSocket error:", err);
    };

    ws.onclose = (e) => {
      console.warn("[WebSocket] Disconnected");
      setIsSocketOpen(false);
      setIsOnline(false);
      if (isManualDisconnectRef.current) {
        isManualDisconnectRef.current = false;
        return;
      }
      
      if (!isWaitingReconnectRef.current && appStateRef.current === "active") {
        console.log("Trying to reconnect")
        reconnect()
        if(isOnSettingsScreenRef.current){
          setShowConnectionAlert(false);
          return;
        }
        setShowConnectionAlert(true);
      }
    };
  };

  const disconnect = () => {
    isManualDisconnectRef.current = true;

    if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
        setSocket(null);
        setIsSocketOpen(false);
    }
  };


  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      appStateRef.current = nextAppState;
      setAppState(nextAppState);

      if (nextAppState === "background" || nextAppState === "inactive") {
        console.log("[WebSocket] App moved to background, closing socket");
        if (socketRef.current) {
          socketRef.current.send(JSON.stringify({ command: "logout", token: tokenRef.current }));
          socketRef.current.onclose = null;
          socketRef.current.close();
          setIsSocketOpen(false);
        }
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!isRestoring && token && appState === "active") {
      console.log("[WebSocket] Connecting from effect");
      connectWebSocket();
    }
  }, [token, isRestoring, appState]);

  const reconnect = () => {
    if (socketRef.current) {
      socketRef.current.close();
    }

    isManualReconnectRef.current = true;
    isWaitingReconnectRef.current = true;
    connectWebSocket();

    setTimeout(() => {
      const ready = socketRef.current?.readyState;
      if (ready !== WebSocket.OPEN) {
        console.warn("[WebSocket] Still disconnected after 10s");
        
        if(!isOnSettingsScreenRef.current){
          setShowConnectionAlert(true);
        }
        else {
          reconnect();
        }
        isWaitingReconnectRef.current = false;
        isManualReconnectRef.current = false;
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
    setShowMatchAlert(true);
  };

  const handleIncomingMessage = async (data: any) => {
    console.log("[WebSocket] Message:", data);
    if (data.command === "private_msg") {
      sendJson({
        command: "save_read_private_msg",
        user_to: data.user_to,
        user_from: data.user_from,
        message: data.message,
        timestamp: data.timestamp || new Date().toISOString(),
        has_been_read: false,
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
        showMatchAlert,
        dismissMatchAlert,
        dismissConnectionAlert,
        setInChat,
        setOutOfChat,
        inChat,
        reconnect,
        disconnect,
        isSocketOpen
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

/**
 * Hook to access WebSocket context
 * 
 * @returns The complete WebSocket context
 * @throws Error if used outside of WebSocketProvider
 * 
 * @example
 * const { sendJson, isSocketOpen } = useWebSocket();
 */
export const useWebSocket = () => useContext(WebSocketContext);