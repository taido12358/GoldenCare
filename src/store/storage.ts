import {MMKV} from 'react-native-mmkv';
import {StateStorage} from 'zustand/middleware';

/**
 * MMKV instance dùng chung cho toàn bộ persist của Zustand.
 * Nhanh hơn AsyncStorage và đồng bộ — theo quy ước trong CLAUDE.md.
 */
export const storage = new MMKV({id: 'goldencare-store'});

/** Adapter để Zustand `persist` ghi/đọc qua MMKV. */
export const zustandStorage: StateStorage = {
  setItem: (name, value) => storage.set(name, value),
  getItem: name => storage.getString(name) ?? null,
  removeItem: name => storage.delete(name),
};
