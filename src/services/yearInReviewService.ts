import apiClient from './apiClient';

export interface YearReviewHighlight {
  id: string;
  title: string;
  event_date: string;
  cover_photo_url: string | null;
  photo_count: number;
}

export interface YearReviewContributor {
  id: string;
  name: string | null;
  avatar_url: string | null;
  memory_count: number;
}

export interface YearInReview {
  year: number;
  total_memories: number;
  total_photos: number;
  total_greetings: number;
  total_family_events: number;
  top_contributor: YearReviewContributor | null;
  highlights: YearReviewHighlight[];
}

export const yearInReviewService = {
  get: (familyId: string, year: number) =>
    apiClient.get<{success: boolean; data: YearInReview}>(
      `/families/${familyId}/year-in-review`,
      {params: {year}},
    ),
};
