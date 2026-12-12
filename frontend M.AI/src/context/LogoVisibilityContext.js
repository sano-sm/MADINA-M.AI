import React, { createContext, useContext, useState } from "react";
import { useAuth } from "@/context/AuthContext";

const key = "madina.logo-visibility.v1";
const defaults = { counts: true, pages: false };
const Context = createContext({ hidePages: false });

export function LogoVisibilityProvider({ children }) {
  const { user } = useAuth();
  const owner = user?.role?.toLowerCase() === "owner";
  const [scopes, setScopes] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      return { counts: typeof saved?.counts === "boolean" ? saved.counts : defaults.counts, pages: saved?.pages === true };
    } catch {
      return defaults;
    }
  });
  const [revealed, setRevealed] = useState(false);
  const canToggle = (scopes.counts || scopes.pages) && (!scopes.pages || owner);
  const toggleScope = (scope) => {
    if (!owner) return;
    const next = { ...scopes, [scope]: !scopes[scope] };
    localStorage.setItem(key, JSON.stringify(next));
    setScopes(next);
    if (next[scope]) setRevealed(false);
  };

  return <Context.Provider value={{
    owner, scopes, revealed, canToggle, toggleScope,
    showCounts: !scopes.counts || (revealed && canToggle),
    hidePages: scopes.pages && (!revealed || !owner),
    toggleEye: () => { if (canToggle) setRevealed((current) => !current); },
  }}>{children}</Context.Provider>;
}

export function useLogoVisibility() {
  return useContext(Context);
}
