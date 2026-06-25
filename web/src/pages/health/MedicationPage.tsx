import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { healthService, Medication } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { Modal } from '../../components/Modal'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

export default function MedicationPage() {
  const { user } = useAuthStore()
  const { members } = useFamilyStore()
  const [meds, setMeds] = useState<Medication[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ medication_name: '', dosage: '', reminder_times: '08:00', start_date: new Date().toISOString().split('T')[0], notes: '' })
  const [saving, setSaving] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState(user?.id ?? '')

  useEffect(() => {
    if (!selectedUserId) { setLoading(false); return }
    setLoading(true)
    healthService.getMedications(selectedUserId).then(r => setMeds(r.data.data.medications)).catch(() => {}).finally(() => setLoading(false))
  }, [selectedUserId])

  const handleAdd = async () => {
    if (!form.medication_name.trim() || !user) return
    setSaving(true)
    try {
      const res = await healthService.createMedication({
        user_id: selectedUserId, medication_name: form.medication_name.trim(),
        dosage: form.dosage || undefined,
        reminder_times: form.reminder_times.split(',').map(t => t.trim()),
        start_date: form.start_date,
        notes: form.notes || undefined,
      })
      setMeds(prev => [res.data.data.medication, ...prev])
      setShowAdd(false)
      setForm({ medication_name: '', dosage: '', reminder_times: '08:00', start_date: new Date().toISOString().split('T')[0], notes: '' })
    } catch { alert('Không thể thêm thuốc') }
    finally { setSaving(false) }
  }

  const handleToggle = async (med: Medication) => {
    await healthService.updateMedication(med.id, { is_active: !med.is_active })
    setMeds(prev => prev.map(m => m.id === med.id ? { ...m, is_active: !m.is_active } : m))
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Xoá thuốc này?')) return
    await healthService.deleteMedication(id)
    setMeds(prev => prev.filter(m => m.id !== id))
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon="💊"
        title="Quản lý uống thuốc"
        subtitle="Lên lịch nhắc nhở uống thuốc và theo dõi tiến độ của gia đình"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
        actions={
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <span>+</span> Thêm lịch uống thuốc
          </Button>
        }
      />

      {/* Member selector */}
      {members.length > 1 && (
        <div className="flex gap-2.5 mb-2 overflow-x-auto pb-2 scrollbar-none">
          {members.map(m => (
            <button 
              key={m.user_id} 
              onClick={() => setSelectedUserId(m.user_id)}
              className={`flex-shrink-0 px-4 py-2 rounded-2xl text-sm font-bold border-2 transition-all duration-200 active:scale-95 cursor-pointer ${
                selectedUserId === m.user_id 
                  ? 'bg-primary border-primary text-white shadow-sm shadow-primary/10' 
                  : 'border-border bg-white text-ink-soft hover:bg-slate-50'
              }`}
            >
              🧑 {m.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : meds.length === 0 ? (
        <EmptyState
          icon="💊"
          title="Chưa có lịch uống thuốc nào"
          message="Hãy lên lịch để hệ thống tự động nhắc nhở uống thuốc đúng giờ."
          action={<Button onClick={() => setShowAdd(true)} size="sm">Thêm lịch thuốc đầu tiên</Button>}
        />
      ) : (
        <div className="grid gap-4">
          {meds.map(m => (
            <div 
              key={m.id} 
              className={`bg-white rounded-3xl border border-border/70 p-5 shadow-card transition-all duration-300 flex items-start gap-4 hover-lift ${
                !m.is_active ? 'opacity-60 bg-slate-50/50' : ''
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl flex-shrink-0">
                💊
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="font-extrabold text-ink text-base md:text-lg leading-snug">{m.medication_name}</h3>
                  <div className="flex items-center gap-3.5 flex-shrink-0">
                    <button 
                      onClick={() => handleToggle(m)} 
                      className={`w-11 h-6 rounded-full transition-colors relative flex items-center cursor-pointer ${
                        m.is_active ? 'bg-success' : 'bg-slate-200'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white shadow absolute transition-transform top-1 left-1 ${
                        m.is_active ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                    <button 
                      onClick={() => handleDelete(m.id)} 
                      className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-all duration-200"
                    >
                      ✕
                    </button>
                  </div>
                </div>
                {m.dosage && <p className="text-sm font-bold text-ink-soft">Liều lượng: {m.dosage}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.reminder_times.map(t => (
                    <Badge key={t} color="blue">
                      ⏰ Nhắc uống lúc {t}
                    </Badge>
                  ))}
                </div>
                {m.notes && (
                  <p className="text-xs text-ink-soft bg-slate-50 p-2.5 rounded-xl border border-dashed border-border/60 mt-2 leading-relaxed">
                    📝 Ghi chú: {m.notes}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Thêm lịch uống thuốc mới">
        <div className="space-y-4 pt-2">
          <Input 
            label="Tên loại thuốc *" 
            placeholder="Ví dụ: Vitamin D3, Thuốc huyết áp..." 
            value={form.medication_name} 
            onChange={e => setForm(f => ({ ...f, medication_name: e.target.value }))} 
            autoFocus 
          />
          <Input 
            label="Liều lượng sử dụng" 
            placeholder="Ví dụ: 1 viên / lần, 5ml..." 
            value={form.dosage} 
            onChange={e => setForm(f => ({ ...f, dosage: e.target.value }))} 
          />
          <Input 
            label="Khung giờ nhắc nhở (cách nhau bằng dấu phẩy)" 
            placeholder="Ví dụ: 08:00, 20:00" 
            value={form.reminder_times} 
            onChange={e => setForm(f => ({ ...f, reminder_times: e.target.value }))} 
            hint="Nhập định dạng 24h, cách nhau bằng dấu phẩy"
          />
          <Input 
            label="Ngày bắt đầu" 
            type="date" 
            value={form.start_date} 
            onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} 
          />
          <Textarea 
            label="Ghi chú thêm" 
            placeholder="Ví dụ: Uống sau khi ăn no, tránh uống chung với trà..." 
            value={form.notes} 
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} 
            rows={3} 
          />
          
          <div className="flex gap-4 pt-4">
            <Button variant="outline" onClick={() => setShowAdd(false)} className="flex-1">
              Hủy bỏ
            </Button>
            <Button onClick={handleAdd} loading={saving} className="flex-1">
              Lưu lịch thuốc
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
