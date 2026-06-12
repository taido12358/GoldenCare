import {create} from 'zustand';
import {createJSONStorage, persist} from 'zustand/middleware';
import {zustandStorage} from './storage';

interface WidgetState {
  latestPhoto: string | null;
  latestGreeting: string | null;
  greetingSender: string | null;
  eventReminder: string | null;
  updatedAt: string | null;
  setWidgetData: (data: {
    photo_url: string | null;
    greeting_content: string | null;
    greeting_sender_name: string | null;
    event_reminder: string | null;
    updated_at: string;
  }) => void;
  clearWidget: () => void;
}

export const useWidgetStore = create<WidgetState>()(
  persist(
    set => ({
      latestPhoto: null,
      latestGreeting: null,
      greetingSender: null,
      eventReminder: null,
      updatedAt: null,
      setWidgetData: data =>
        set({
          latestPhoto: data.photo_url,
          latestGreeting: data.greeting_content,
          greetingSender: data.greeting_sender_name,
          eventReminder: data.event_reminder,
          updatedAt: data.updated_at,
        }),
      clearWidget: () =>
        set({
          latestPhoto: null,
          latestGreeting: null,
          greetingSender: null,
          eventReminder: null,
          updatedAt: null,
        }),
    }),
    {
      name: 'widget-store',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
