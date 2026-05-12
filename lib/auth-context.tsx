import React, { createContext, useContext, useEffect, useState } from "react";
import { storage } from "./storage";
import { api, type User } from "./api-client";

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextValue extends AuthState {
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  setUser: () => {},
  logout: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await storage.getToken();
        if (token) {
          const stored = await storage.getUser();
          if (stored) {
            setUser(stored);
          }
          // Try refreshing from server
          try {
            const profile = await api.auth.getProfile();
            setUser(profile);
            await storage.setUser(profile);
          } catch {
            // Token may be expired — keep stored user or clear
          }
        }
      } catch {
        // no stored auth
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const logout = async () => {
    await api.auth.logout();
    setUser(null);
  };

  const refreshProfile = async () => {
    try {
      const profile = await api.auth.getProfile();
      setUser(profile);
      await storage.setUser(profile);
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        setUser,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
