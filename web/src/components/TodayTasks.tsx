import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from './Icon'
import { Button } from './Button'
import { Badge } from './Badge'
import type { HomeTask } from '../services/homeTaskService'
import type { HomeTasksState } from '../hooks/useHomeTasks'

const TYPE_ICON: Record<HomeTask['type'], IconName> = {
  medication: 'bandaids',
  checkin: 'phone',
  todo: 'calendar-check',
}

/** Đi tới màn xử lý đúng việc đó khi bấm vào tiêu đề. */
function destination(t: HomeTask): string {
  if (t.type === 'medication' && t.person_id) return `/health/medications?user_id=${t.person_id}`
  if (t.type === 'checkin' && t.person_id) return `/family-group/members/${t.person_id}`
  if (t.type === 'todo' && t.event_id) return `/calendar/event/${t.event_id}`
  return '/home'
}

function checkLabel(t: HomeTask, done: boolean): string {
  if (t.completable === 'todo') return done ? 'Bỏ đánh dấu đã xong' : 'Đánh dấu đã xong'
  return t.state === 'acked' ? 'Bỏ đánh dấu đã nhắc' : t.type === 'checkin' ? 'Đánh dấu đã gọi hỏi thăm' : 'Đánh dấu đã nhắc người thân'
}

interface Props {
  state: HomeTasksState
  /** 'card' = trong cột chính (dưới xl), 'panel' = trong RightPanel (từ xl) */
  variant: 'card' | 'panel'
}

/**
 * Danh sách "Nhiệm vụ hôm nay" — dữ liệu thật, tích được thật:
 *  - thuốc ông bà / báo "cần gọi" / "mệt": tích = "đã nhắc / đã gọi", cả nhà cùng thấy ai đã lo (task_acks);
 *    ông bà tự bấm "đã uống" trên máy mình thì việc tự biến mất (con cháu không tích hộ được thuốc — đúng luật server);
 *  - việc cần làm của sự kiện sắp tới: tích = hoàn thành thật (event_todos).
 */
export function TodayTasks({ state, variant }: Props) {
  const navigate = useNavigate()
  const { tasks, doneKeys, loading, error, reload, toggle, busyKey } = state
  const isPanel = variant === 'panel'
  const open = tasks.filter(t => t.state === 'open' && !doneKeys.has(t.key)).length

  if (loading && tasks.length === 0) {
    return <div className="space-y-3" aria-busy="true">{[0, 1].map(i => <div key={i} className="h-10 rounded-xl bg-warm-50 animate-pulse" />)}</div>
  }
  if (error && tasks.length === 0) {
    return (
      <div className="text-center space-y-3">
        <p className="text-sm font-medium text-muted flex items-center justify-center gap-2">
          <Icon name="warning" size={18} className="text-warning" /> Không tải được nhiệm vụ hôm nay.
        </p>
        <Button variant="outline" size="sm" onClick={reload}>Thử lại</Button>
      </div>
    )
  }
  if (tasks.length === 0) {
    return (
      <div className="flex items-start gap-3 text-sm text-ink-soft">
        <Icon name="check-circle" size={22} weight="fill" className="text-success flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-ink">Hôm nay không còn việc cần làm</p>
          <p className="mt-1 leading-relaxed">Việc sẽ hiện ở đây khi người thân còn thuốc chưa uống, báo "gọi cho tôi" hoặc mệt, hay sự kiện sắp tới có việc cần chuẩn bị.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-ink-soft" role="status">
        {open > 0 ? `Còn ${open} việc` : 'Đã xong hết các việc hôm nay'}
      </p>
      <ul className={isPanel ? 'space-y-4' : 'space-y-3'}>
        {tasks.map((task, i) => {
          const done = task.completable === 'todo' ? doneKeys.has(task.key) : task.state === 'acked'
          const busy = busyKey === task.key
          // Màu đỏ chỉ dành cho việc liên quan sức khỏe ông bà (thuốc trễ giờ, "cần gọi"); việc chuẩn bị sự kiện chỉ xếp lên trước.
          const alert = task.urgent && task.type !== 'todo' && !done
          return (
            <li key={task.key} className="flex items-start gap-3 animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={checkLabel(task, done)}
                disabled={!task.completable || busy}
                onClick={() => void toggle(task)}
                className={`mt-0.5 w-[22px] h-[22px] rounded-[5px] flex-shrink-0 border-2 flex items-center justify-center transition-colors disabled:opacity-60
                  ${done ? 'bg-success border-success text-white' : alert ? 'border-danger hover:bg-danger-light' : 'border-primary hover:bg-primary-light'}`}
              >
                {done && <Icon name="check" size={14} weight="bold" />}
              </button>
              <button
                type="button"
                onClick={() => navigate(destination(task))}
                className="min-w-0 flex-1 text-left group"
              >
                <p className={`flex items-start gap-2 font-semibold leading-snug group-hover:text-primary transition-colors ${isPanel ? 'text-base' : 'text-sm'} ${done ? 'text-ink-soft line-through' : 'text-ink'}`}>
                  <Icon name={TYPE_ICON[task.type]} size={16} className={`mt-[3px] flex-shrink-0 ${alert ? 'text-danger' : 'text-primary'}`} />
                  <span className="min-w-0 break-words">{task.title}</span>
                </p>
                <p className={`mt-1 text-xs font-medium ${alert ? 'text-danger' : 'text-ink-soft'}`}>{task.subtitle}</p>
                {task.state === 'acked' && task.completable === 'ack' && (
                  <p className="mt-1">
                    <Badge color="green">Đã nhắc{task.acked_by_name ? ` · ${task.acked_by_name}` : ''}</Badge>
                  </p>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {tasks.some(t => t.type === 'medication') && (
        <p className="text-xs text-ink-soft leading-relaxed">
          Thuốc: người thân tự bấm "đã uống" trên máy của mình. Bạn bấm ô vuông để báo cả nhà "mình đã nhắc rồi".
        </p>
      )}
    </div>
  )
}
