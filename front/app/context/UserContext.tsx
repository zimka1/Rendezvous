import React, { createContext, useContext, useState } from "react";

type UserContextType = {
    userId: number | null;
    token: string | null;
    barId:      number | null;
    tableNum:   number | null;
    theme: "dark" | "light";
    setUserId: (id: number | null) => void;
    setToken: (token: string | null) => void;
    setBarId:   (id: number | null)   => void;
    setTableNum:(num: number | null)  => void;
    setTheme: (theme: "dark" | "light") => void;
};

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: React.ReactNode }) => {
    const [userId,    setUserId]    = useState<number | null>(null);
    const [token,     setToken]     = useState<string | null>(null);
    const [barId,     setBarId]     = useState<number | null>(null);
    const [tableNum,  setTableNum]  = useState<number | null>(null);
    const [theme,  setTheme]        = useState<"dark" | "light">("dark");
    return (
      <UserContext.Provider
        value={{
          userId, token, barId, tableNum, theme,
          setUserId, setToken, setBarId, setTableNum, setTheme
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
