import api from './api'

export interface HealthRecord { id: string; user_id: string; record_date: string; steps: number; step_goal: number; weight_kg: number | null; height_cm: number | null; water_intake_ml: number; water_goal_ml: number }
export interface Medication { id: string; user_id: string; created_by: string; medication_name: string; dosage: string | null; reminder_times: string[]; start_date: string; end_date: string | null; is_active: boolean; notes: string | null; quantity_total: number | null; quantity_remaining: number | null; photo_url: string | null }
export interface MedicationLog { id: string; reminder_id: string; user_id: string; scheduled_time: string; taken_at: string | null; status: 'taken' | 'skipped' | 'pending' }
export interface BMIResult { bmi: number; bmi_category: string; tdee_kcal: number; friendly_message: string }
/** Một lần tính BMI được lưu lại — dùng cho lịch sử thay đổi trên BMIPage. */
export interface BMIRecord { id: string; user_id: string; weight_kg: number; height_cm: number; bmi: number; bmi_category: string; tdee_kcal: number; activity_level: string; gender: string; recorded_at: string }
export interface TodayMedLog { id: string; medication_id: string; scheduled_time: string; status: 'taken' | 'skipped' | 'pending' | 'missed'; taken_at: string | null; medication_name: string; dosage: string | null }
/** Dữ liệu gộp cho màn "Hôm nay" (GET /families/:fid/members/:uid/today). */
export interface TodayEvent { id: string; title: string; event_type: string; solar_date: string; days_until: number; lunar_day: number | null; lunar_month: number | null; is_holiday: boolean; category_icon: string | null }
export interface TodayData {
  date: string
  person: { id: string; name: string | null; role: string }
  medications: {
    total: number; taken: number; missed: number
    next: (TodayMedLog & { is_overdue: boolean }) | null
    logs: TodayMedLog[]
  }
  water: { ml: number; goal_ml: number }
  steps: { steps: number; goal: number } | null
  events: TodayEvent[]
  unread_greetings: number | null
}
export interface AdherenceDay { date: string; total: number; taken: number; missed: number; percent: number | null }
export interface AdherenceResult { from: string; to: string; days: number; overall_percent: number | null; daily: AdherenceDay[] }
/** 1 ông/bà trong màn tổng hợp cả dòng họ (GET /family-groups/:gid/elders/today, ADR-0012). */
export interface GroupElderToday extends TodayData { family_id: string; family_name: string }

export const healthService = {
  /** Một request gom thuốc + nước + bước chân + sự kiện + lời chúc chưa đọc cho "Hôm nay". */
  getToday: (familyId: string, userId: string, date?: string) =>
    api.get<{ success: boolean; data: TodayData }>(`/families/${familyId}/members/${userId}/today`, { params: date ? { date } : undefined }),

  /** "Ông bà cả họ hôm nay thế nào" (ADR-0012) — mọi ông bà trong dòng họ người gọi được phép xem
   * (nhánh mình luôn thấy; nhánh khác chỉ thấy nếu ông/bà đó đã bật health_share_scope='group'). */
  getGroupEldersToday: (groupId: string, date?: string) =>
    api.get<{ success: boolean; data: { date: string; elders: GroupElderToday[] } }>(
      `/family-groups/${groupId}/elders/today`, { params: date ? { date } : undefined },
    ),

  getRecord: (date: string, userId?: string) =>
    api.get<{ success: boolean; data: HealthRecord }>(`/health/records/${date}`, { params: userId ? { user_id: userId } : undefined }),

  // Lịch sử theo khoảng (cho biểu đồ/xu hướng)
  getRecordsRange: (from: string, to: string, userId?: string) =>
    api.get<{ success: boolean; data: { records: HealthRecord[] } }>('/health/records', { params: { from, to, ...(userId ? { user_id: userId } : {}) } }),

  upsertRecord: (date: string, data: Partial<HealthRecord>) =>
    api.put<{ success: boolean; data: HealthRecord }>(`/health/records/${date}`, data),

  // Lịch uống thuốc hôm nay (tự sinh log nếu thiếu)
  getMedicationsToday: (userId: string, date: string) =>
    api.get<{ success: boolean; data: { logs: TodayMedLog[] } }>('/health/medications/today', { params: { user_id: userId, date } }),

  getMedications: (userId: string) =>
    api.get<{ success: boolean; data: { medications: Medication[] } }>('/health/medications', { params: { user_id: userId } }),

  createMedication: (data: { user_id: string; medication_name: string; dosage?: string; reminder_times: string[]; start_date: string; end_date?: string | null; notes?: string; quantity_total?: number | null; photo_url?: string | null }) =>
    api.post<{ success: boolean; data: { medication: Medication } }>('/health/medications', data),

  updateMedication: (id: string, data: Partial<Medication>) =>
    api.put<{ success: boolean }>(`/health/medications/${id}`, data),

  deleteMedication: (id: string) =>
    api.delete<{ success: boolean }>(`/health/medications/${id}`),

  updateMedicationLog: (logId: string, status: 'taken' | 'skipped') =>
    api.put<{ success: boolean }>(`/health/medications/logs/${logId}`, { status }),

  // Tỷ lệ tuân thủ uống thuốc theo ngày (cho biểu đồ 7/30 ngày)
  getAdherence: (userId: string, days: number) =>
    api.get<{ success: boolean; data: AdherenceResult }>('/health/medications/adherence', { params: { user_id: userId, days } }),

  getMedicationLogs: (userId: string, date: string) =>
    api.get<{ success: boolean; data: { logs: MedicationLog[] } }>('/health/medications/logs', { params: { user_id: userId, date } }),

  calculateBMI: (data: { weight_kg: number; height_cm: number; age: number; activity_level: string; gender: 'male' | 'female' }) =>
    api.post<{ success: boolean; data: BMIResult }>('/health/calculate', data),

  /** Lưu 1 lần tính BMI — gọi ngay sau calculateBMI thành công. */
  saveBMIRecord: (data: { weight_kg: number; height_cm: number; bmi: number; bmi_category: string; tdee_kcal: number; activity_level: string; gender: string }) =>
    api.post<{ success: boolean; data: { record: BMIRecord } }>('/health/bmi-records', data),

  /** Lịch sử các lần tính BMI (mới nhất trước). */
  getBMIHistory: (limit?: number) =>
    api.get<{ success: boolean; data: { records: BMIRecord[] } }>('/health/bmi-records', { params: limit ? { limit } : undefined }),

  /** Quét ảnh đơn thuốc bằng Claude Vision (web) — trả về danh sách thuốc gợi ý để review. */
  scanPrescriptionImage: (user_id: string, image_url: string, family_id?: string) =>
    api.post<{ success: boolean; data: PrescriptionScanResult }>('/health/prescriptions/scan-image', { user_id, image_url, family_id }),

  /** Xác nhận danh sách thuốc sau khi đã review/sửa — tạo lịch uống thuốc thật. */
  confirmPrescriptionScan: (scanId: string, medications: PrescriptionMedication[]) =>
    api.post<{ success: boolean; data: { medications: Array<{ id: string; medication_name: string }> } }>(
      `/health/prescriptions/${scanId}/confirm`, { medications }
    ),

  /** Bỏ qua kết quả quét (không tạo lịch nào). */
  discardPrescriptionScan: (scanId: string) =>
    api.delete<{ success: boolean }>(`/health/prescriptions/${scanId}`),

  /** Ông bà báo trạng thái — gửi push notification + thông báo ứng dụng tới con cháu */
  checkIn: (familyId: string, message?: string, status: 'healthy'|'tired'|'call_me' = 'healthy') =>
    api.post<{ success: boolean; data: { sent: boolean; recipients: number; health_status: string } }>('/health/checkin', { family_id: familyId, message, status }),
}

export interface PrescriptionMedication {
  medication_name: string; dosage: string | null; reminder_times: string[]
  duration_days: number | null; start_date?: string; end_date?: string | null
  notes?: string | null; confidence?: 'low' | 'medium' | 'high'
}
export interface PrescriptionScanResult {
  scan_id: string; medications: PrescriptionMedication[]
}
