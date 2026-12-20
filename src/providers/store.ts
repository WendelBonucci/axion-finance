"use client";
import { createContext, useContext } from "react";

const local = {
  version: 0,
  upgrade: async (): Promise<void> => {},
  keys: () => Object.keys(localStorage),
  async setMany(changes: Map<string, string>) {
    const previous = new Map([...changes.keys()].map((key) => [key, localStorage.getItem(key)]));
    try {
      for (const [key, value] of changes) localStorage.setItem(key, value);
      return true;
    } catch {
      for (const [key, value] of previous) {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      }
      return false;
    }
  },
  getItem: (key: string): string | null => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};
export const Store = createContext(local);
export const useStore = () => useContext(Store);
