import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";

interface ThemeContextValue {
  dark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("theme") === "dark";
    } catch {
      return false;
    }
  });

  // #region agent log
  useEffect(() => {
    const root = document.documentElement;
    fetch('http://127.0.0.1:7243/ingest/d08b7969-a4e0-4ebe-a790-58e01d89837d',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId:'admin-tab-debug-4',hypothesisId:'H9',location:'ThemeContext.tsx:mount',message:'theme provider mounted',data:{stateDark:dark,rootHasDarkClass:root.classList.contains('dark'),storedTheme:localStorage.getItem('theme')},timestamp:Date.now()})}).catch(()=>{});
  }, []);
  // #endregion

  useEffect(() => {
    const root = document.documentElement;
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/d08b7969-a4e0-4ebe-a790-58e01d89837d',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId:'admin-tab-debug-4',hypothesisId:'H10',location:'ThemeContext.tsx:theme-effect:before',message:'applying theme class',data:{stateDark:dark,beforeHasDarkClass:root.classList.contains('dark')},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
    if (dark) {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/d08b7969-a4e0-4ebe-a790-58e01d89837d',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId:'admin-tab-debug-4',hypothesisId:'H10',location:'ThemeContext.tsx:theme-effect:after',message:'theme class applied',data:{stateDark:dark,afterHasDarkClass:root.classList.contains('dark')},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
  }, [dark]);

  const toggle = () => setDark((prev) => !prev);

  return (
    <ThemeContext.Provider value={{ dark, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
