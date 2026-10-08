import apiClient from './apiClient';

export interface SearchMemory {
  id: string;
  title: string;
  event_date: string;
  cover_photo_url: string | null;
}

export interface SearchEvent {
  id: string;
  title: string;
  event_type: string;
  solar_date: string;
}

export interface SearchMember {
  id: string;
  name: string;
  avatar_url: string | null;
  role: string;
}

export interface SearchGreeting {
  id: string;
  content: string;
  occasion: string | null;
  created_at: string;
  sender: {id: string; name: string};
  receiver: {id: string; name: string};
}

export interface GlobalSearchResult {
  memories: SearchMemory[];
  events: SearchEvent[];
  members: SearchMember[];
  greetings: SearchGreeting[];
}

export const searchService = {
  search: (familyId: string, q: string) =>
    apiClient.get<{success: boolean; data: GlobalSearchResult}>(
      `/families/${familyId}/search`,
      {params: {q}},
    ),
};
