import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HistoryItem, Language } from '../types';

interface HistoryContextType {
  history: HistoryItem[];
  addHistoryItem: (item: Omit<HistoryItem, 'id' | 'timestamp'>) => Promise<void>;
  deleteHistoryItem: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
}

const HISTORY_STORAGE_KEY = '@lingua_ai_translation_history_v1';
const MAX_HISTORY_ITEMS = 50;

const HistoryContext = createContext<HistoryContextType>({
  history: [],
  addHistoryItem: async () => {},
  deleteHistoryItem: async () => {},
  clearHistory: async () => {},
  toggleFavorite: async () => {},
});

export const HistoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const saved = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setHistory(parsed);
          }
        }
      } catch (err) {
        console.warn('Failed to load translation history', err);
      }
    };
    loadHistory();
  }, []);

  const persist = async (items: HistoryItem[]) => {
    setHistory(items);
    try {
      await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.warn('Failed to save translation history', err);
    }
  };

  const addHistoryItem = async (item: Omit<HistoryItem, 'id' | 'timestamp'>) => {
    const newItem: HistoryItem = {
      ...item,
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      isFavorite: false,
    };

    // Filter out immediate identical duplicate
    const filtered = history.filter(
      (h) => !(h.sourceText === item.sourceText && h.targetLang.code === item.targetLang.code)
    );

    const updated = [newItem, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    await persist(updated);
  };

  const deleteHistoryItem = async (id: string) => {
    const updated = history.filter((h) => h.id !== id);
    await persist(updated);
  };

  const clearHistory = async () => {
    await persist([]);
  };

  const toggleFavorite = async (id: string) => {
    const updated = history.map((item) =>
      item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
    );
    await persist(updated);
  };

  return (
    <HistoryContext.Provider
      value={{ history, addHistoryItem, deleteHistoryItem, clearHistory, toggleFavorite }}
    >
      {children}
    </HistoryContext.Provider>
  );
};

export const useHistory = () => useContext(HistoryContext);
