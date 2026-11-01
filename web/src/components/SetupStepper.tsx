interface SetupStepperProps {
  currentStep: 1 | 2 | 3
}

/**
 * Chỉ báo 3 bước của luồng tạo tài khoản (thiết kế `03 · Xác thực & Onboarding`): bước hiện tại là viên
 * dài màu cam, bước đã qua chấm cam nhạt, bước sau chấm xám + chữ "Bước n/3".
 * Bước 1 Hoàn thiện hồ sơ → 2 Tạo / tham gia gia đình → 3 Chào mừng.
 */
export function SetupStepper({ currentStep }: SetupStepperProps) {
  return (
    <div className="flex items-center gap-2 mb-6" aria-label={`Bước ${currentStep} trên 3`}>
      {[1, 2, 3].map(n => (
        <span
          key={n}
          aria-hidden
          className={`h-2 rounded-full ${n === currentStep ? 'w-6 bg-primary' : n < currentStep ? 'w-2 bg-primary/50' : 'w-2 bg-border'}`}
        />
      ))}
      <span className="ml-1 text-xs font-semibold text-ink-soft">Bước {currentStep}/3</span>
    </div>
  )
}
