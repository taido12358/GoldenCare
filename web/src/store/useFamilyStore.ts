import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MyFamily, FamilyMember } from '../services/familyService'

interface FamilyState {
  currentFamily: MyFamily | null
  members: FamilyMember[]
  setCurrentFamily: (family: MyFamily | null) => void
  setMembers: (members: FamilyMember[]) => void
  clearFamily: () => void
}

export const useFamilyStore = create<FamilyState>()(
  persist(
    set => ({
      currentFamily: null,
      members: [],
      setCurrentFamily: family => set({ currentFamily: family }),
      setMembers: members => set({ members }),
      clearFamily: () => set({ currentFamily: null, members: [] }),
    }),
    { name: 'gm-family', partialize: state => ({ currentFamily: state.currentFamily }) },
  ),
)
