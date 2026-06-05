import {create} from 'zustand';
import {createJSONStorage, persist} from 'zustand/middleware';
import {zustandStorage} from './storage';

export interface FamilyMember {
  id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  role: 'admin' | 'member' | 'elder';
  joined_at: string;
}

interface FamilyState {
  familyId: string | null;
  familyName: string | null;
  inviteCode: string | null;
  members: FamilyMember[];
  myRole: 'admin' | 'member' | 'elder' | null;
  setFamily: (id: string, name: string, inviteCode: string) => void;
  setMembers: (members: FamilyMember[]) => void;
  setMyRole: (role: 'admin' | 'member' | 'elder') => void;
  clearFamily: () => void;
}

export const useFamilyStore = create<FamilyState>()(
  persist(
    set => ({
      familyId: null,
      familyName: null,
      inviteCode: null,
      members: [],
      myRole: null,
      setFamily: (id, name, inviteCode) =>
        set({familyId: id, familyName: name, inviteCode}),
      setMembers: members => set({members}),
      setMyRole: role => set({myRole: role}),
      clearFamily: () =>
        set({familyId: null, familyName: null, inviteCode: null, members: [], myRole: null}),
    }),
    {
      name: 'family-store',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
