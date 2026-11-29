import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import * as authService from "../modules/auth/services/authService";
import { onSessionExpired } from "../services/api";
import { AuthContext } from "./authContextObject";


/*
 * status: "loading"        -> checking the refresh cookie on first load
 *         "authenticated"  -> user is set
 *         "anonymous"      -> not logged in
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");
  const [sessionExpired, setSessionExpired] = useState(false);

  const clear = useCallback(() => {
    setUser(null);
    setStatus("anonymous");
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    onSessionExpired(() => {
      clear();
      setSessionExpired(true);
    });

    let cancelled = false;
    authService
      .restoreSession()
      .then((u) => {
        if (cancelled) return;
        setUser(u);
        setStatus("authenticated");
      })
      .catch(() => !cancelled && setStatus("anonymous"));
    return () => {
      cancelled = true;
    };
  }, [clear]);

  const signIn = useCallback((u) => {
    setUser(u);
    setStatus("authenticated");
    setSessionExpired(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      sessionExpired,
      dismissSessionExpired: () => setSessionExpired(false),
      login: async (credentials) => {
        const u = await authService.login(credentials);
        signIn(u);
        return u;
      },
      register: async (details) => {
        const u = await authService.register(details);
        signIn(u);
        return u;
      },
      logout: async () => {
        await authService.logout().catch(() => {});
        clear();
      },
      logoutEverywhere: async () => {
        await authService.logoutEverywhere();
        clear();
      },
      updateUser: setUser,
    }),
    [user, status, sessionExpired, signIn, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
