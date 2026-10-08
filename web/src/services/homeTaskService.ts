import api from './api'

export type HomeTaskType = 'medication' | 'checkin' | 'todo'

/** Một nhiệm vụ hôm nay — server tính từ dữ liệu thật (thuốc ông bà, báo "cần gọi/mệt", việc cần làm của sự kiện). */
export interface HomeTask {
  key: string
  type: HomeTaskType
  title: string
  subtitle: string
  person_id: string | null
  person_name: string | null
  urgent: boolean
  state: 'open' | 'acked'
  /** 'ack' = bấm "đã nhắc"; 'todo' = tích xong việc thật; null = chỉ xem */
  completable: 'ack' | 'todo' | null
  acked_by_name: string | null
  acked_at: string | null
  event_id: string | null
  todo_id: string | null
}

export interface HomeTasksData {
  date: string
  tasks: HomeTask[]
  summary: { open: number; acked: number }
}

export const homeTaskService = {
  getToday: (fid: string) =>
    api.get<{ success: boolean; data: HomeTasksData }>(`/families/${fid}/tasks/today`),
  ack: (fid: string, key: string) =>
    api.put<{ success: boolean; data: { task: HomeTask | null; summary: HomeTasksData['summary'] } }>(
      `/families/${fid}/tasks/${encodeURIComponent(key)}/ack`),
  unack: (fid: string, key: string) =>
    api.delete<{ success: boolean }>(`/families/${fid}/tasks/${encodeURIComponent(key)}/ack`),
}
