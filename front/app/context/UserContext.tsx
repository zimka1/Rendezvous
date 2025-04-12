import React, { createContext, useContext, useState } from "react";

type UserContextType = {
    userId: number | null;
    token: string | null;
    setUserId: (id: number | null) => void;
    setToken: (token: string | null) => void;
};

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: React.ReactNode }) => {
    const [userId, setUserId] = useState<number | null>(null);
    const [token, setToken] = useState<string | null>(null);

    return (
        <UserContext.Provider value={{ userId, token, setUserId, setToken }}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = () => {
    const context = useContext(UserContext);
    if (!context) throw new Error("useUser must be used inside <UserProvider>");
    return context;
};
