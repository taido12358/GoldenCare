interface SetupStepperProps {
  currentStep: 1 | 2 | 3
}

const STEP_LABELS = ['Đăng nhập', 'Về bạn', 'Gia đình']

/**
 * Progress stepper 3 bước dùng chung cho luồng thiết lập tài khoản mới:
 * ProfileSetupPage (bước 2) → CreateFamilyPage (bước 3).
 */
export function SetupStepper({ currentStep }: SetupStepperProps) {
  const nodes: React.ReactNode[] = []

  STEP_LABELS.forEach((_, i) => {
    const n = i + 1
    const done = n < currentStep
    const active = n === currentStep

    nodes.push(
      <div
        key={`dot-${i}`}
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors
          ${done ? 'bg-success text-white' : active ? 'bg-primary text-white' : 'bg-surface border-2 border-border text-ink-faint'}`}
      >
        {done ? '✓' : n}
      </div>
    )

    if (i < STEP_LABELS.length - 1) {
      nodes.push(
        <div
          key={`line-${i}`}
          className={`flex-1 h-0.5 mx-2 rounded-full transition-colors ${done ? 'bg-success' : 'bg-border'}`}
        />
      )
    }
  })

  return (
    <div className="mb-7">
      <div className="flex items-center">{nodes}</div>
      <p className="text-xs font-medium text-ink-faint mt-2.5">
        Bước {currentStep}/3 · {STEP_LABELS[currentStep - 1]}
      </p>
    </div>
  )
}
