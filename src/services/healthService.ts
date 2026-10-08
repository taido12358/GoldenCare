import apiClient from './apiClient';

export interface HealthRecord {
  id: string;
  user_id: string;
  record_date: string;
  steps: number;
  step_goal: number;
  weight_kg: number | null;
  height_cm: number | null;
  water_intake_ml: number;
  water_goal_ml: number;
}

export interface Medication {
  id: string;
  user_id: string;
  created_by: string;
  medication_name: string;
  dosage: string | null;
  reminder_times: string[];
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  notes: string | null;
  // Theo dõi tồn thuốc — null = không theo dõi (mặc định)
  quantity_total: number | null;
  quantity_remaining: number | null;
  // Ảnh viên/vỉ thuốc — ông bà nhận diện "viên màu hồng" dễ hơn đọc tên thuốc
  photo_url: string | null;
}

export interface MedicationLog {
  id: string;
  medication_id: string;
  user_id: string;
  scheduled_time: string;
  taken_at: string | null;
  // 'missed' = quá giờ 2 tiếng mà chưa đánh dấu (cron server tự chuyển) — khác 'skipped' (chủ động bỏ qua)
  status: 'taken' | 'skipped' | 'pending' | 'missed';
  medication_name?: string;
  dosage?: string | null;
  photo_url?: string | null;
}

export interface AdherenceDay {
  date: string;
  total: number;
  taken: number;
  missed: number;
  percent: number | null; // null = ngày không có lịch thuốc (khác 0%)
}

export interface AdherenceResult {
  from: string;
  to: string;
  days: number;
  overall_percent: number | null;
  daily: AdherenceDay[];
}

export interface BMITDEEResult {
  bmi: number;
  bmi_category: string;
  tdee_kcal: number;
  friendly_message: string;
}

// ─── Quét đơn thuốc (OCR → gợi ý lịch uống thuốc) ───────────────────────────

export interface PrescriptionMedicationCandidate {
  medication_name: string;
  dosage: string | null;
  reminder_times: string[];
  start_date: string;
  end_date: string | null;
  notes: string | null;
  confidence: 'low' | 'medium' | 'high';
}

export interface PrescriptionScanResult {
  scan_id: string;
  raw_text: string;
  medications: PrescriptionMedicationCandidate[];
}

export const healthService = {
  // userId: đọc bản ghi của thành viên khác trong gia đình (vd con cháu xem ông bà).
  // Bỏ trống → backend trả bản ghi của chính người đang đăng nhập.
  getRecord: (date: string, userId?: string) =>
    apiClient.get<{success: boolean; data: HealthRecord}>(`/health/records/${date}`, {
      params: userId ? {user_id: userId} : undefined,
    }),

  // Lịch sử theo khoảng (cho biểu đồ/xu hướng bước chân, nước, cân nặng).
  getRecords: (from: string, to: string, userId?: string) =>
    apiClient.get<{success: boolean; data: {records: HealthRecord[]}}>('/health/records', {
      params: {from, to, ...(userId ? {user_id: userId} : {})},
    }),

  upsertRecord: (date: string, data: Partial<HealthRecord>) =>
    apiClient.put<{success: boolean; data: HealthRecord}>(`/health/records/${date}`, data),

  syncSteps: (date: string, steps: number) =>
    apiClient.post<{success: boolean}>(`/health/records/${date}/steps`, {steps}),

  // Sinh (nếu thiếu) + trả lịch uống thuốc hôm nay cho 1 người.
  getMedicationsToday: (userId?: string, date?: string) =>
    apiClient.get<{success: boolean; data: {logs: MedicationLog[]}}>(
      '/health/medications/today',
      {params: {...(userId ? {user_id: userId} : {}), ...(date ? {date} : {})}},
    ),

  getMedications: (userId: string) =>
    apiClient.get<{success: boolean; data: {medications: Medication[]}}>('/health/medications', {
      params: {user_id: userId},
    }),

  createMedication: (data: {
    user_id: string;
    medication_name: string;
    dosage?: string;
    reminder_times: string[];
    start_date: string;
    end_date?: string | null;
    notes?: string;
    quantity_total?: number | null;
    photo_url?: string | null;
  }) => apiClient.post<{success: boolean; data: {medication: Medication}}>('/health/medications', data),

  updateMedication: (id: string, data: Partial<Medication>) =>
    apiClient.put<{success: boolean}>(`/health/medications/${id}`, data),

  deleteMedication: (id: string) =>
    apiClient.delete<{success: boolean}>(`/health/medications/${id}`),

  updateMedicationLog: (logId: string, status: 'taken' | 'skipped') =>
    apiClient.put<{success: boolean}>(`/health/medications/logs/${logId}`, {status}),

  // Tỷ lệ tuân thủ uống thuốc theo ngày trong `days` ngày gần nhất (cho biểu đồ).
  getAdherence: (userId: string, days: number) =>
    apiClient.get<{success: boolean; data: AdherenceResult}>('/health/medications/adherence', {
      params: {user_id: userId, days},
    }),

  // Lời nhắc giọng nói cho 1 liều thuốc (Supertonic) — audio_url=null nếu server tắt TTS.
  getMedicationVoice: (logId: string) =>
    apiClient.get<{success: boolean; data: {text: string; audio_url: string | null}}>(
      `/health/medications/logs/${logId}/voice`,
    ),

  getMedicationLogs: (userId: string, date: string) =>
    apiClient.get<{success: boolean; data: {logs: MedicationLog[]}}>('/health/medications/logs', {
      params: {user_id: userId, date},
    }),

  calculateBMI: (data: {
    weight_kg: number;
    height_cm: number;
    age: number;
    activity_level: string;
    gender: 'male' | 'female';
  }) => apiClient.post<{success: boolean; data: BMITDEEResult}>('/health/calculate', data),

  // Gửi văn bản đã đọc được từ ảnh đơn thuốc (OCR chạy ngay trên điện thoại — xem
  // src/services/ocrService.ts) để server tách thành danh sách thuốc gợi ý.
  // CHƯA lưu vào lịch thuốc — cần gọi confirmPrescriptionScan sau khi người dùng xem/sửa.
  scanPrescription: (userId: string, imageUrl: string, rawText: string) =>
    apiClient.post<{success: boolean; data: PrescriptionScanResult}>(
      '/health/prescriptions/scan',
      {user_id: userId, image_url: imageUrl, raw_text: rawText},
    ),

  confirmPrescriptionScan: (
    scanId: string,
    medications: Array<{
      medication_name: string;
      dosage?: string | null;
      reminder_times: string[];
      start_date: string;
      end_date?: string | null;
      notes?: string | null;
    }>,
  ) =>
    apiClient.post<{
      success: boolean;
      data: {medications: Array<{id: string; medication_name: string}>};
    }>(`/health/prescriptions/${scanId}/confirm`, {medications}),

  discardPrescriptionScan: (scanId: string) =>
    apiClient.delete<{success: boolean}>(`/health/prescriptions/${scanId}`),
};
