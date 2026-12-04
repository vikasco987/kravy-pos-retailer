"use client";
// src/components/ThemeProvider.tsx
import React, { createContext, useContext, useEffect } from "react";

type Theme = "light";
type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: "light";
  setTheme: (t: "light" | "dark" | "system") => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const LS_KEY = "kravy:theme";

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark");
    root.style.colorScheme = "light";
    try {
      localStorage.setItem(LS_KEY, "light");
    } catch {}
  }, []);

  const value: ThemeContextValue = {
    theme: "light",
    resolvedTheme: "light",
    setTheme: () => {},
    toggleTheme: () => {},
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
