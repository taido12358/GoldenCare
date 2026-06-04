import apiClient from './apiClient';

export interface Plan {
  id: string;
  name: string;
  storage_gb: number;
  price_vnd: number;
}

export interface Subscription {
  plan: string;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  storage_percent: number;
  expires_at: string | null;
}

export interface PaymentTransaction {
  id: string;
  plan: string;
  amount_vnd: number;
  payment_method: string;
  gateway_tx_id: string | null;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  created_at: string;
  completed_at: string | null;
}

export const subscriptionService = {
  getPlans: () =>
    apiClient.get<{success: boolean; data: {plans: Plan[]}}>('/subscriptions/plans'),

  getCurrentSubscription: (familyId: string) =>
    apiClient.get<{success: boolean; data: Subscription}>(`/families/${familyId}/subscription`),

  checkout: (data: {family_id: string; plan: string; payment_method: string}) =>
    apiClient.post<{
      success: boolean;
      data: {transaction_id: string; payment_url: string; expires_in_seconds: number};
    }>('/subscriptions/checkout', data),

  getTransactions: (familyId: string) =>
    apiClient.get<{success: boolean; data: {transactions: PaymentTransaction[]}}>(
      `/families/${familyId}/transactions`,
    ),
};
