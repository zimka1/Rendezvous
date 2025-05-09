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
  verified: boolean;
  barLat: number | null;
  barLong: number | null;
  inBar: boolean;
  registration: boolean | false;
  setRegistration: (state: boolean) => void;
  setInBar: (state: boolean) => void;
  setUserId: (id: number | null) => void;
  setToken: (token: string | null) => void;
  setBarId: (id: number | null) => void;
  setTableNum: (num: number | null) => void;
  setTheme: (theme: "dark" | "light") => void;
  setRole: (role: string | null) => void;
  setUidsSeen: (ids: number[]) => void;
  addUidSeen: (id: number) => void;
  resetUserContext: () => Promise<void>;
  setVerified: (value: boolean) => void;
  setBarLat: (latitude: number) => void;
  setBarLong: (longitude: number) => void;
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
  const [verified, setVerifiedState] = useState(false);
  const [barLat, setBarLatState] = useState<number | null>(null);
  const [barLong, setBarLongState] = useState<number | null>(null);
  const [inBar, setInBarState] = useState<boolean>(false);
  const [registration, setRegistrationState] = useState<boolean>(false);
  // Wrap setters to update both state and AsyncStorage

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem('uids_seen');
      setUidsSeenState(stored ? JSON.parse(stored) : []);
    })();
  }, []);
  
  const setInBar = async (state: boolean) => {
    setInBarState(state);
    await AsyncStorage.setItem("inBar", JSON.stringify(state));
  };

  const setRegistration= async (state: boolean) => {
    await AsyncStorage.setItem('reg_user', JSON.stringify(state));
    setRegistrationState(state);
  };


  const setUidsSeen = async (ids: number[]): Promise<number[]> => {
    await AsyncStorage.setItem('uids_seen', JSON.stringify(ids));
    setUidsSeenState(ids);
    return ids;
  };

  const addUidSeen = (id: number): Promise<number[]> => {
    return new Promise((resolve) => {
      setUidsSeenState((prev) => {
        if (prev.includes(id)) {
          console.log(`[addUidSeen] ID ${id} already seen.`);
          resolve(prev);
          return prev;
        }
        const updated = [...prev, id];
        console.log(`[addUidSeen] Adding ID ${id} to seen list`);
        AsyncStorage.setItem('uids_seen', JSON.stringify(updated)).then(() => {
          console.log(`[addUidSeen] Saved to AsyncStorage:`, updated);
          resolve(updated);
        });
        return updated;
      });
    });
  };
  

  const setVerified = async (value: boolean) => {
    setVerifiedState(value);
    await AsyncStorage.setItem("verified", value ? "true" : "false");
  };
  const setUserId = async (id: number | null) => {
    setUserIdState(id);
    if (id !== null) await AsyncStorage.setItem("user_id", id.toString());
    else await AsyncStorage.removeItem("user_id");
  };


  const resetUserContext = async () => {
    setUserIdState(null);
    setTokenState(null);
    setBarIdState(null);
    setTableNumState(null);
    setThemeState("dark");
    setRoleState(null);
    setUidsSeen([]);
    setVerified(false)
    setBarLatState(null)
    setBarLongState(null)
    setRegistrationState(false)

    await AsyncStorage.multiRemove([
      "user_id",
      "token",
      "bar_id",
      "table_num",
      "theme",
      "role",
      "verified",
      "bar_latitude",
      "bar_longitude",
      "reg_user"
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

  const setBarLat = async (latitude: number | null) => {
    setBarLatState(latitude)
    if (latitude !== null)
       void AsyncStorage.setItem("bar_latitude", latitude.toString());
    else await AsyncStorage.removeItem("bar_latitude");
  };

  const setBarLong = async (longitude: number | null) => {
    setBarLongState(longitude)
    if (longitude !== null)
       void AsyncStorage.setItem("bar_longitude", longitude.toString());
    else await AsyncStorage.removeItem("bar_longitude");
  };

  const setBarId = async (id: number | null) => {
    setBarIdState(id);
    if (id !== null)
       void AsyncStorage.setItem("bar_id", id.toString());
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
      const storedVerified = await AsyncStorage.getItem("verified");
      const storedBarLat = await AsyncStorage.getItem("bar_latitude");
      const storedBarLong = await AsyncStorage.getItem("bar_longitude");
      const storedRegistrationState = await AsyncStorage.getItem("reg_user");

      if (storedUserId) setUserIdState(parseInt(storedUserId));
      if (storedToken) setTokenState(storedToken);
      if (storedTheme === "dark" || storedTheme === "light") setThemeState(storedTheme);
      if (storedBarId) setBarIdState(parseInt(storedBarId));
      if (storedTableNum) setTableNumState(parseInt(storedTableNum));
      if (storedRole) setRoleState(storedRole);
      if (storedVerified === "true") setVerifiedState(true);
      if(storedBarLat) setBarLatState(Number(storedBarLat));
      if(storedBarLong) setBarLatState(Number(storedBarLong));
      if(storedRegistrationState) setRegistrationState(Boolean(storedRegistrationState)) ;
      

      if (storedToken && storedUserId && storedRole) {
        if (storedVerified !== "true" && storedRole !== "waiter") {
          router.replace("./screens/notVerifiedScreen")
        } else {
          if (storedRole === "waiter") {
            router.replace("./screens/waiterScreen");
          } else {
            router.replace("./screens/qrCodeScanner");
          }
        }
      }

      setIsRestoring(false);
    };

    restoreSession();
  }, []);

  return (
    <UserContext.Provider
      value={{
        userId, token, barId, tableNum, theme, role, verified, uids_seen, barLat, barLong, inBar, registration,
        setUserId, setToken, setBarId, setTableNum, setTheme, setRole, setVerified, setUidsSeen, setRegistration,
        addUidSeen, resetUserContext, setBarLat, setBarLong, setInBar,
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
