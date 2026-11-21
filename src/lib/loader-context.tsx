"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface LoaderContextValue {
  ready: boolean;
  complete: () => void;
}

const LoaderContext = createContext<LoaderContextValue>({
  ready: false,
  complete: () => {},
});

export const LOADER_STORAGE_KEY = "shivam-portfolio-loaded";

export function LoaderProvider({ children }: { children: ReactNode }) {
  // `ready` flips only when the preloader has finished counting to 100
  // (repeat visits just count faster - see Preloader), so it can never
  // slide away mid-count.
  const [ready, setReady] = useState(false);

  // Stable identity so the preloader's timeline is never restarted by a
  // provider re-render.
  const complete = useCallback(() => {
    try {
      sessionStorage.setItem(LOADER_STORAGE_KEY, "true");
    } catch {
      /* private mode - ignore */
    }
    setReady(true);
  }, []);

  const value = useMemo(() => ({ ready, complete }), [ready, complete]);

  return (
    <LoaderContext.Provider value={value}>
      {children}
    </LoaderContext.Provider>
  );
}

export function useLoader() {
  return useContext(LoaderContext);
}