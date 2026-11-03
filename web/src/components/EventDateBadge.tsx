import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { CalendarEvent } from '../services/calendarService'
import { EVENT_TYPES } from '../config/constants'
import { Icon, type IconName } from './Icon'
import { solarToLunar } from '../utils/lunarCalendar'

const dayKey = (ev: Pick<CalendarEvent, 'solar_date'>) => (ev.solar_date ?? '').slice(0, 10)

/**
 * "15/9 âm" (thêm "N" nếu tháng nhuận) của một sự kiện. Lấy từ lunar_* của server; nếu thiếu thì tự quy đổi từ
 * ngày dương — ràng buộc (iv): mọi thẻ sự kiện đều có ngày âm, không được bỏ trống.
 */
export function eventLunarLabel(ev: Pick<CalendarEvent, 'solar_date' | 'lunar_day' | 'lunar_month' | 'is_leap_month'>): string {
  if (ev.lunar_day && ev.lunar_month) return `${ev.lunar_day}/${ev.lunar_month}${ev.is_leap_month ? 'N' : ''} âm`
  const [y, m, d] = dayKey(ev).split('-').map(Number)
  const l = solarToLunar(y, m, d)
  return `${l.lunarDay}/${l.lunarMonth}${l.isLeapMonth ? 'N' : ''} âm`
}

/** Ô ngày của thẻ sự kiện: số dương lớn · "Th 10" · ngày âm (ràng buộc iv). */
export function EventDateBadge({ ev, className = '' }: { ev: Pick<CalendarEvent, 'solar_date' | 'lunar_day' | 'lunar_month' | 'is_leap_month'>; className?: string }) {
  const k = dayKey(ev)
  return (
    <span className={`flex-shrink-0 w-14 rounded-2xl bg-surface border border-border py-1 text-center ${className}`}>
      <span className="block text-lg font-extrabold text-ink leading-none">{k.slice(8, 10)}</span>
      <span className="block text-[10px] text-ink-soft">Th {Number(k.slice(5, 7))}</span>
      <span className="block text-[10px] font-bold text-primary-dark">{eventLunarLabel(ev)}</span>
    </span>
  )
}

/** Hàng sự kiện dùng chung cho Sắp tới / Tìm sự kiện: ô ngày dương + âm · tên · loại · nhãn nhánh · còn mấy ngày. */
export function EventListRow({ ev, otherBranch, onOpen }: { ev: CalendarEvent; otherBranch?: boolean; onOpen: () => void }) {
  const et = EVENT_TYPES[ev.event_type]
  const left = ev.days_until
  return (
    <button type="button" onClick={onOpen} className="w-full flex items-center gap-4 rounded-3xl bg-surface border border-border px-4 py-3 text-left hover:border-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
      <EventDateBadge ev={ev} />
      <span className="flex-1 min-w-0">
        <span className="block text-base font-extrabold text-ink truncate">{ev.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
          <span className="inline-flex items-center gap-1"><Icon name={et.iconName} size={14} /> {ev.category_name || et.label}</span>
          {ev.recurrence === 'lunar_yearly' && <span>· Lặp hằng năm theo âm lịch</span>}
          {otherBranch && ev.family_name && <span className="px-2 py-0.5 rounded-full bg-primary-light font-bold text-primary-dark">{ev.family_name}</span>}
        </span>
      </span>
      <span className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-bold ${left === 0 ? 'bg-danger-light text-danger' : left < 0 ? 'bg-warm-50 text-ink-soft' : 'bg-primary-light text-primary-dark'}`}>
        {left === 0 ? 'Hôm nay' : left === 1 ? 'Ngày mai' : left > 0 ? `Còn ${left} ngày` : `${-left} ngày trước`}
      </span>
    </button>
  )
}

/** Đầu trang con của Lịch: "Quay lại Lịch" + icon viên kem + tiêu đề + mô tả. */
export function CalendarSubHeader({ icon, title, subtitle, children }: { icon: IconName; title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="space-y-3">
      <Link to="/calendar" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline">
        <Icon name="arrow-left" size={18} /> Quay lại Lịch
      </Link>
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary-dark"><Icon name={icon} size={24} /></span>
          <div className="min-w-0">
            <h1 className="font-display text-[26px] md:text-[30px] font-extrabold text-ink leading-tight">{title}</h1>
            {subtitle && <p className="text-sm text-ink-soft">{subtitle}</p>}
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
