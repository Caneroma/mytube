import React, { createContext, useContext, useState, useEffect } from 'react';
import { getSystemISTTheme } from './themeUtils';
import { useUser } from './AuthContext';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState('dark');
  const [isInitialized, setIsInitialized] = useState(false);
  const { user } = useUser();

  useEffect(() => {
    const localTheme = localStorage.getItem('mytube_theme');
    if (localTheme === 'light' || localTheme === 'dark') {
      setThemeState(localTheme);
    } else {
      setThemeState(getSystemISTTheme());
    }
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    if (!isInitialized || !user?.theme_preference) return;
    if (user.theme_preference === 'light' || user.theme_preference === 'dark') {
      setThemeState(user.theme_preference);
      localStorage.setItem('mytube_theme', user.theme_preference);
    }
  }, [user?.id, user?.theme_preference, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme, isInitialized]);

  const setTheme = (newTheme) => {
    const targetTheme = typeof newTheme === 'function' ? newTheme(theme) : newTheme;
    setThemeState(targetTheme);
    localStorage.setItem('mytube_theme', targetTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
