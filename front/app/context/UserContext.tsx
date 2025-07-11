import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useWebSocket } from "../context/WebSocketContext";
import { SERVER_IP} from "../config"
import { themes } from '../components/colors';

/**
 * User context containing all application state and methods
 * 
 * @property userId - Current user ID or null if not logged in
 * @property token - Authentication token or null
 * @property barId - Current bar ID or null
 * @property tableNum - Current table number or null
 * @property theme - UI theme preference ("dark" | "light")
 * @property role - User role or null
 * @property isRestoring - Whether context is restoring state
 * @property uids_seen - List of seen user IDs
 * @property verified - Whether user is verified
 * @property barLat - Bar latitude coordinate
 * @property barLong - Bar longitude coordinate
 * @property inBar - Whether user is currently in bar
 * @property registration - Registration status
 * @property apiQueue - Queue of pending API requests
 * @property isOnline - Online status flag
 * @property isOnSettingsScreen - Settings screen state flag
 * @method setIsOnSettingsScreen - Sets settings screen state
 * @method addToQueue - Adds API request to queue
 * @method setIsOnline - Sets online status
 * @method processQueue - Processes API queue
 * @method setRegistration - Sets registration status
 * @method setInBar - Sets in-bar status
 * @method setUserId - Sets user ID
 * @method setToken - Sets auth token
 * @method setBarId - Sets bar ID
 * @method setTableNum - Sets table number
 * @method setTheme - Sets UI theme
 * @method setRole - Sets user role
 * @method setUidsSeen - Sets list of seen IDs
 * @method addUidSeen - Adds ID to seen list
 * @method resetUserContext - Resets all context values
 * @method setVerified - Sets verification status
 * @method setBarLat - Sets bar latitude
 * @method setBarLong - Sets bar longitude
 */
export type UserContextType = {
   /** Current user ID or null if not logged in */
  userId: number | null;
  token: string | null;
  barId: number | null;
  tableNum: number | null;
  theme: string | null;
  role: string | null;
  isRestoring: boolean;
  uids_seen: number[];
  verified: boolean;
  barLat: number | null;
  barLong: number | null;
  inBar: boolean;
  registration: boolean | false;
  apiQueue: ApiQueueItem[];
  isOnline: boolean;
  isOnSettingsScreen: boolean;
  setIsOnSettingsScreen: (value: boolean) => void;
  addToQueue: (item: ApiQueueItem) => void;
  setIsOnline: (state: boolean) => void;
  processQueue: () => Promise<void>;
  setRegistration: (state: boolean) => void;
  setInBar: (state: boolean) => void;
  setUserId: (id: number | null) => void;
  setToken: (token: string | null) => void;
  setBarId: (id: number | null) => void;
  setTableNum: (num: number | null) => void;
  setTheme: (theme: string | null) => void;
  setRole: (role: string | null) => void;
  setUidsSeen: (ids: number[]) => void;
  addUidSeen: (id: number) => void;
  resetUserContext: () => Promise<void>;
  setVerified: (value: boolean) => void;
  setBarLat: (latitude: number) => void;
  setBarLong: (longitude: number) => void;
};

interface ApiQueueItem {
  url: string;
  method: string;
  data: any;
  retryCount?: number;
}


const UserContext = createContext<UserContextType | undefined>(undefined);

/**
 * Provider component that supplies user context to the application
 * 
 * @param children - React child components
 * 
 * @remarks
 * This provider manages all user-related state including:
 * - Authentication state
 * - User preferences
 * - API queue management
 * - Persistent storage synchronization
 */
export const UserProvider = ({ children }: { children: React.ReactNode }) => {
  const [userId, setUserIdState] = useState<number | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [barId, setBarIdState] = useState<number | null>(null);
  const [tableNum, setTableNumState] = useState<number | null>(null);
  const [theme, setThemeState] = useState<string | null>("midnight");
  const [role, setRoleState] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [uids_seen, setUidsSeenState] = useState<number[]>([]);
  const [verified, setVerifiedState] = useState(false);
  const [barLat, setBarLatState] = useState<number | null>(null);
  const [barLong, setBarLongState] = useState<number | null>(null);
  const [inBar, setInBarState] = useState<boolean>(false);
  const [registration, setRegistrationState] = useState<boolean>(false);
  const [apiQueue, setApiQueue] = useState<ApiQueueItem[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [isOnSettingsScreen, setIsOnSettingsScreen] = useState(false);
  const isOnLineRef = useRef(isOnline);

  useEffect(() => {
      isOnLineRef .current = isOnline;
      }, [isOnline]);

  useEffect(() => {
    if (isOnline && apiQueue.length > 0) {
      console.log('Connection restored, processing queue...');
      processQueue();
    }
  }, [isOnLineRef])

  const addToQueue = (item: ApiQueueItem) => {
    console.log("Adding to queue")
    setApiQueue(prev => [...prev, { ...item, retryCount: 0 }]);
  };

  const processQueue = async () => {
    if (!isOnline || apiQueue.length === 0 || !token) return;
    console.log("starting processing queue")
    const successItems: ApiQueueItem[] = [];
    const failedItems: ApiQueueItem[] = [];
    
    for (const item of apiQueue) {
      try {
        const response = await fetch(`${SERVER_IP}${item.url}`, {
          method: item.method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify(item.data),
        });
        
        if (response.ok) {
          successItems.push(item);
        } else {
          failedItems.push({
            ...item,
            retryCount: (item.retryCount || 0) + 1
          });
        }
      } catch (error) {
        console.error('Queue item failed:', error);
        failedItems.push({
          ...item,
          retryCount: (item.retryCount || 0) + 1
        });
      }
    }
    

    setApiQueue(prev => [
      ...prev.filter(item => !successItems.includes(item)),
      ...failedItems.filter(item => (item.retryCount || 0) < 3) 
    ]);
  };

  useEffect(() => {
    if (isOnline) {
      processQueue();
    }
  }, [isOnline]);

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

  const setTheme = async (theme: string | null) => {
    setThemeState(theme);
    if (theme) await AsyncStorage.setItem("theme", theme);
    else await AsyncStorage.removeItem("theme");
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
      if (storedTheme && themes[storedTheme]) setThemeState(storedTheme);
      if (storedBarId) setBarIdState(parseInt(storedBarId));
      if (storedTableNum) setTableNumState(parseInt(storedTableNum));
      if (storedRole) setRoleState(storedRole);
      if (storedVerified === "true") setVerifiedState(true);
      if (storedBarLat) setBarLatState(Number(storedBarLat));
      if (storedBarLong) setBarLatState(Number(storedBarLong));
      if (storedRegistrationState) setRegistrationState(Boolean(storedRegistrationState)) ;


      if (storedToken && storedUserId && storedRole) {
        if (storedVerified !== "true" && storedRole !== "waiter") {
          router.replace("./screens/qrCodeScanner")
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
        userId, token, barId, tableNum, theme, role, verified, uids_seen, barLat, barLong, inBar, registration, isOnline, apiQueue,
        setUserId, setToken, setBarId, setTableNum, setTheme, setRole, setVerified, setUidsSeen, setRegistration,
        addUidSeen, resetUserContext, setBarLat, setBarLong, setInBar, 
        addToQueue,
        setIsOnline,
        processQueue,
        isRestoring,
        isOnSettingsScreen,
      setIsOnSettingsScreen,
      }}
    >


      {children}
    </UserContext.Provider>
  );
};

/**
 * Hook to access the user context
 * 
 * @returns The complete user context
 * @throws Error if used outside of UserProvider
 * 
 * @example
 * const { userId, token } = useUser();
 */
export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) throw new Error("useUser must be used inside <UserProvider>");
  return context;
};
