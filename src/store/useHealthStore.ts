import {create} from 'zustand';

interface HealthState {
  todaySteps: number;
  stepGoal: number;
  waterMl: number;
  waterGoal: number;
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  tdee: number | null;
  setTodaySteps: (steps: number) => void;
  setStepGoal: (goal: number) => void;
  setWaterData: (ml: number, goal: number) => void;
  addWater: (ml: number) => void;
  setBodyMetrics: (weight: number | null, height: number | null) => void;
  setBMITDEE: (bmi: number, tdee: number) => void;
  clearHealth: () => void;
}

export const useHealthStore = create<HealthState>((set, get) => ({
  todaySteps: 0,
  stepGoal: 3000,
  waterMl: 0,
  waterGoal: 2000,
  weightKg: null,
  heightCm: null,
  bmi: null,
  tdee: null,
  setTodaySteps: (steps) => set({todaySteps: steps}),
  setStepGoal: (goal) => set({stepGoal: goal}),
  setWaterData: (ml, goal) => set({waterMl: ml, waterGoal: goal}),
  addWater: (ml) => set({waterMl: get().waterMl + ml}),
  setBodyMetrics: (weight, height) => set({weightKg: weight, heightCm: height}),
  setBMITDEE: (bmi, tdee) => set({bmi, tdee}),
  clearHealth: () =>
    set({
      todaySteps: 0,
      stepGoal: 3000,
      waterMl: 0,
      waterGoal: 2000,
      weightKg: null,
      heightCm: null,
      bmi: null,
      tdee: null,
    }),
}));
