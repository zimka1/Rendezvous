import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useWebSocket } from "../context/WebSocketContext";


type UserContextType = {
  userId: number | null;
  token: string | null;
  barId: number | null;
  tableNum: number | null;
  theme: "dark" | "light";
  role: string | null;
  isRestoring: boolean;
  uids_seen: number[];
  setUserId: (id: number | null) => void;
  setToken: (token: string | null) => void;
  setBarId: (id: number | null) => void;
  setTableNum: (num: number | null) => void;
  setTheme: (theme: "dark" | "light") => void;
  setRole: (role: string | null) => void;
  setUidsSeen: (ids: number[]) => void;
  addUidSeen: (id: number) => void; 
  resetUserContext: () => Promise<void>;
};


const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: React.ReactNode }) => {
  const [userId, setUserIdState] = useState<number | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [barId, setBarIdState] = useState<number | null>(null);
  const [tableNum, setTableNumState] = useState<number | null>(null);
  const [theme, setThemeState] = useState<"dark" | "light">("dark");
  const [role, setRoleState] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [uids_seen, setUidsSeenState] = useState<number[]>([]);
  // Wrap setters to update both state and AsyncStorage
  const setUserId = async (id: number | null) => {
    setUserIdState(id);
    if (id !== null) await AsyncStorage.setItem("user_id", id.toString());
    else await AsyncStorage.removeItem("user_id");
  };
  const setUidsSeen = async (ids: number[]) => {
    console.log('SET uids_seen:', ids);
    await AsyncStorage.setItem('uids_seen', JSON.stringify(ids));
    setUidsSeenState(ids);
  };
  
  // Гарантированное добавление с проверкой дубликатов
  const addUidSeen = async (id: number) => {
    console.log('ADDING uid:', id, 'to:', uids_seen);
    setUidsSeenState(prev => {
      const newUids = prev.includes(id) ? prev : [...prev, id];
      console.log('NEW uids_seen:', newUids);
      AsyncStorage.setItem('uids_seen', JSON.stringify(newUids)); // Не ждём завершения
      return newUids;
    });
  };
  const resetUserContext = async () => {
    setUserIdState(null);
    setTokenState(null);
    setBarIdState(null);
    setTableNumState(null);
    setThemeState("dark");
    setRoleState(null);
    setUidsSeen([]);
  
    await AsyncStorage.multiRemove([
      "user_id",
      "token",
      "bar_id",
      "table_num",
      "theme",
      "role"
    ]);
  };

 
  const setRole = async (role: string | null) => {
    setRoleState(role);
    if (role) await AsyncStorage.setItem("role", role);
    else await AsyncStorage.removeItem("role");
  };

  const setToken = async (token: string | null) => {
    setTokenState(token);
    if (token) await AsyncStorage.setItem("token", token);
    else await AsyncStorage.removeItem("token");
  };

  const setTheme = async (theme: "dark" | "light") => {
    setThemeState(theme);
    await AsyncStorage.setItem("theme", theme);
  };

  const setBarId = async (id: number | null) => {
    setBarIdState(id);
    if (id !== null) await AsyncStorage.setItem("bar_id", id.toString());
    else await AsyncStorage.removeItem("bar_id");
  };

  const setTableNum = async (num: number | null) => {
    setTableNumState(num);
    if (num !== null) await AsyncStorage.setItem("table_num", num.toString());
    else await AsyncStorage.removeItem("table_num");
  };

  const router = useRouter();

  useEffect(() => {
    const restoreSession = async () => {
      const storedUserId = await AsyncStorage.getItem("user_id");
      const storedToken = await AsyncStorage.getItem("token");
      const storedTheme = await AsyncStorage.getItem("theme");
      const storedBarId = await AsyncStorage.getItem("bar_id");
      const storedTableNum = await AsyncStorage.getItem("table_num");
      const storedRole = await AsyncStorage.getItem("role");

      if (storedUserId) setUserIdState(parseInt(storedUserId));
      if (storedToken) setTokenState(storedToken);
      if (storedTheme === "dark" || storedTheme === "light") setThemeState(storedTheme);
      if (storedBarId) setBarIdState(parseInt(storedBarId));
      if (storedTableNum) setTableNumState(parseInt(storedTableNum));
      if (storedRole) setRoleState(storedRole);

      if (storedToken && storedUserId && storedRole) {
        if (storedRole === "waiter") {
          router.replace("./screens/waiterScreen");
        } else {
          router.replace("./screens/qrCodeScanner");
        }
      }
      
      setIsRestoring(false);
    };

    restoreSession();
  }, []);

  return (
    <UserContext.Provider
      value={{
        userId, token, barId, tableNum, theme, role, uids_seen,
        setUserId, setToken, setBarId, setTableNum, setTheme, setRole, setUidsSeen, addUidSeen, resetUserContext,
        isRestoring
      }}
    >

      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) throw new Error("useUser must be used inside <UserProvider>");
  return context;
};
