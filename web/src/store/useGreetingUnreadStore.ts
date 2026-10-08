import { create } from 'zustand'

interface GreetingUnreadState {
  count: number
  setCount: (n: number) => void
  decrement: (by?: number) => void
}

export const useGreetingUnreadStore = create<GreetingUnreadState>((set) => ({
  count: 0,
  setCount: (n) => set({ count: Math.max(0, n) }),
  decrement: (by = 1) => set((s) => ({ count: Math.max(0, s.count - by) })),
}))
