import { useFamilyStore } from '../store/useFamilyStore'
import type { PlanId } from '../config/constants'

const PLAN_ORDER: PlanId[] = ['free', 'basic', 'premium', 'family_plus']

/** Trả về true nếu gói hiện tại của gia đình >= minPlan. */
export function usePlanGate(minPlan: PlanId): boolean {
  const plan = (useFamilyStore(s => s.currentFamily?.subscription_plan) ?? 'free') as PlanId
  return PLAN_ORDER.indexOf(plan) >= PLAN_ORDER.indexOf(minPlan)
}

/** Trả về gói hiện tại của gia đình. */
export function useCurrentPlan(): PlanId {
  return (useFamilyStore(s => s.currentFamily?.subscription_plan) ?? 'free') as PlanId
}
