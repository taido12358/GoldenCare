import api from './api'

/** max_members do server tính theo chế độ hiện hành (gói thật khi bật thanh toán; hạn mức beta khi tắt). */
export interface Plan { id: string; name: string; storage_gb: number; price_vnd: number; max_members?: number }
export interface Subscription { plan: string; storage_used_bytes: number; storage_limit_bytes: number; storage_percent: number; expires_at: string | null }
export interface PaymentTransaction { id: string; plan: string; amount_vnd: number; payment_method: string; gateway_tx_id: string | null; status: 'pending' | 'success' | 'failed' | 'refunded'; created_at: string; completed_at: string | null }

export interface PayosQr { qr_code: string; checkout_url: string; account_number: string; account_name: string; amount: number; description: string }

export const subscriptionService = {
  getPlans: () => api.get<{ success: boolean; data: { plans: Plan[]; payments_enabled?: boolean } }>('/subscriptions/plans'),
  getCurrentSubscription: (fid: string) => api.get<{ success: boolean; data: Subscription }>(`/families/${fid}/subscription`),
  checkout: (data: { family_id: string; plan: string; payment_method: string }) =>
    api.post<{ success: boolean; data: { transaction_id: string; payment_url: string; expires_in_seconds: number; payos?: PayosQr } }>('/subscriptions/checkout', data),
  getTransactions: (fid: string) => api.get<{ success: boolean; data: { transactions: PaymentTransaction[] } }>(`/families/${fid}/transactions`),
  getTransaction: (fid: string, txid: string) =>
    api.get<{ success: boolean; data: { transaction: Pick<PaymentTransaction, 'id' | 'plan' | 'status'> } }>(`/families/${fid}/transactions/${txid}`),
}
