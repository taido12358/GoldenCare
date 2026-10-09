import { useCallback, useEffect, useRef, useState } from 'react'
import { homeTaskService, HomeTask } from '../services/homeTaskService'
import { calendarService } from '../services/calendarService'
import { toast } from '../store/useToastStore'
import { useAuthStore } from '../store/useAuthStore'
import { getFriendlyErrorMessage } from '../utils/errorMessage'

const REFRESH_MS = 60_000

export interface HomeTasksState {
  tasks: HomeTask[]
  /** key các việc cần làm vừa được tích xong trong phiên này (hiện gạch ngang tới lần tải kế tiếp) */
  doneKeys: Set<string>
  loading: boolean
  error: boolean
  reload: () => void
  /** Bật/tắt "đã nhắc / đã gọi" (thuốc, check-in) hoặc tích xong việc cần làm (sự kiện). */
  toggle: (task: HomeTask) => Promise<void>
  busyKey: string | null
}

/**
 * "Nhiệm vụ hôm nay" của Trang chủ Con cháu — dữ liệu thật từ `GET /families/:fid/tasks/today`.
 * Một nơi giữ state cho cả hai bố cục (thẻ trong cột chính dưới `xl` và panel phải từ `xl`), nên chỉ gọi API MỘT lần.
 * Tự làm mới mỗi 60 giây và khi quay lại tab (ông bà có thể vừa bấm "đã uống" trên máy của họ).
 * Tích/bỏ tích lạc quan, lỗi thì hoàn tác + báo lỗi thân thiện.
 */
export function useHomeTasks(familyId: string | undefined, enabled: boolean): HomeTasksState {
  const [tasks, setTasks] = useState<HomeTask[]>([])
  const [doneKeys, setDoneKeys] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const myName = useAuthStore(s => s.user?.name)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const load = useCallback(async () => {
    if (!familyId || !enabled) { setTasks([]); setLoading(false); return }
    try {
      const r = await homeTaskService.getToday(familyId)
      if (!alive.current) return
      setTasks(r.data.data.tasks)
      setDoneKeys(new Set())
      setError(false)
    } catch {
      if (alive.current) setError(true)
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [familyId, enabled])

  useEffect(() => {
    setLoading(true)
    void load()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load() }, REFRESH_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [load])

  const toggle = useCallback(async (task: HomeTask) => {
    if (!familyId || !task.completable || busyKey) return
    setBusyKey(task.key)
    try {
      if (task.completable === 'ack') {
        const willAck = task.state !== 'acked'
        // lạc quan: đổi trạng thái ngay, hoàn tác nếu lỗi
        setTasks(ts => ts.map(t => t.key === task.key
          ? { ...t, state: willAck ? 'acked' : 'open', acked_by_name: willAck ? (myName ?? null) : null }
          : t))
        try {
          if (willAck) {
            const r = await homeTaskService.ack(familyId, task.key)
            const fresh = r.data.data.task
            if (fresh && alive.current) setTasks(ts => ts.map(t => t.key === task.key ? fresh : t))
          } else {
            await homeTaskService.unack(familyId, task.key)
            if (alive.current) setTasks(ts => ts.map(t => t.key === task.key ? { ...t, state: 'open', acked_by_name: null, acked_at: null } : t))
          }
        } catch (err) {
          if (alive.current) setTasks(ts => ts.map(t => t.key === task.key ? task : t))
          const status = (err as { response?: { status?: number } })?.response?.status
          if (status === 404) { toast.info('Việc này không còn nữa — có thể người thân đã tự làm xong.'); void load() }
          else toast.error(getFriendlyErrorMessage(err, 'Không đánh dấu được. Vui lòng thử lại.'))
        }
      } else if (task.completable === 'todo' && task.event_id && task.todo_id) {
        const wasDone = doneKeys.has(task.key)
        setDoneKeys(s => { const n = new Set(s); if (wasDone) n.delete(task.key); else n.add(task.key); return n })
        try {
          await calendarService.updateTodo(familyId, task.event_id, task.todo_id, { is_done: !wasDone })
        } catch (err) {
          if (alive.current) setDoneKeys(s => { const n = new Set(s); if (wasDone) n.add(task.key); else n.delete(task.key); return n })
          toast.error(getFriendlyErrorMessage(err, 'Không cập nhật được việc này. Vui lòng thử lại.'))
        }
      }
    } finally {
      if (alive.current) setBusyKey(null)
    }
  }, [familyId, busyKey, doneKeys, load, myName])

  return { tasks, doneKeys, loading, error, reload: () => { void load() }, toggle, busyKey }
}
