import { Icon, IconName } from '../Icon'
import { Logo } from '../Logo'
import { APP_NAME } from '../../config/constants'

export function PhoneMockup() {
  return (
    <div className="relative mx-auto w-fit">
      <div className="w-[200px] md:w-[240px] h-[400px] md:h-[480px] rounded-[36px] border-[8px] border-ink/10 bg-surface shadow-lg overflow-hidden">
        <div className="h-full flex flex-col bg-gradient-to-b from-warm-100 to-surface">
          <div className="bg-primary h-14 flex items-center justify-center gap-2">
            <Logo sizeClass="w-7 h-7" boxClass="text-xs" />
            <span className="text-white text-xs font-semibold">{APP_NAME}</span>
          </div>
          <div className="flex-1 p-3 flex flex-col gap-2.5 overflow-hidden">
            <div className="bg-surface rounded-2xl p-3 shadow-card">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
                  <Icon name="calendar-heart" size={14} className="text-primary" />
                </div>
                <div className="h-2 w-1/2 bg-warm-100 rounded" />
              </div>
              <div className="h-2 w-3/4 bg-warm-100 rounded" />
            </div>
            <div className="bg-primary/10 rounded-2xl p-3 flex items-center justify-center" style={{ height: 80 }}>
              <Icon name="images" size={28} className="text-primary/50" />
            </div>
            <div className="bg-surface rounded-2xl p-3 shadow-card">
              <div className="h-2 w-2/3 bg-warm-100 rounded mb-2" />
              <div className="h-2 w-1/2 bg-warm-100 rounded mb-2" />
              <div className="h-2 w-3/4 bg-warm-100 rounded" />
            </div>
            <div className="bg-surface rounded-2xl p-3 shadow-card flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-secondary-light flex items-center justify-center flex-shrink-0">
                <Icon name="heart-pulse" size={14} className="text-secondary" />
              </div>
              <div className="flex-1">
                <div className="h-2 w-full bg-warm-100 rounded mb-1.5" />
                <div className="h-2 w-2/3 bg-warm-100 rounded" />
              </div>
            </div>
          </div>
          <div className="h-12 border-t border-border/40 flex items-center justify-around px-2">
            {(['home', 'calendar', 'images', 'heart-pulse', 'settings'] as IconName[]).map((ic, idx) => (
              <div key={ic} className={`flex flex-col items-center gap-0.5 ${idx === 0 ? 'text-primary' : 'text-ink-faint'}`}>
                <Icon name={ic} size={16} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-28 h-6 bg-primary/20 blur-xl rounded-full" />
    </div>
  )
}
