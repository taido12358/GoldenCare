import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService, Medication } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { Modal } from '../../components/Modal'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'

export default function MedicationPage() {
  const navigate = useNavigate()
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
    <div className="page-container">
      <button onClick={() => navigate('/health')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">💊 Quản lý thuốc</h1>
        <Button size="sm" onClick={() => setShowAdd(true)}>+ Thêm thuốc</Button>
      </div>

      {/* Member selector */}
      {members.length > 1 && (
        <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
          {members.map(m => (
            <button key={m.user_id} onClick={() => setSelectedUserId(m.user_id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm border transition-colors ${selectedUserId === m.user_id ? 'bg-primary text-white border-primary' : 'border-border text-ink-soft hover:bg-bg'}`}>
              {m.name}
            </button>
          ))}
        </div>
      )}

      {loading ? <PageLoader /> : meds.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-2xl border border-border">
          <div className="text-4xl mb-3">💊</div>
          <p className="text-muted">Chưa có thuốc nào</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {meds.map(m => (
            <div key={m.id} className={`bg-surface rounded-2xl border p-4 shadow-card ${!m.is_active ? 'opacity-50' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="font-medium text-ink">{m.medication_name}</p>
                  {m.dosage && <p className="text-sm text-muted">{m.dosage}</p>}
                  <div className="flex flex-wrap gap-1 mt-2">
                    {m.reminder_times.map(t => <Badge key={t} color="blue">⏰ {t}</Badge>)}
                  </div>
                  {m.notes && <p className="text-xs text-ink-soft mt-1">{m.notes}</p>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => handleToggle(m)} className={`w-10 h-5 rounded-full transition-colors ${m.is_active ? 'bg-success' : 'bg-border'}`}>
                    <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform mx-0.5 ${m.is_active ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                  <button onClick={() => handleDelete(m.id)} className="text-muted hover:text-danger text-sm">✕</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Thêm thuốc mới">
        <div className="flex flex-col gap-3">
          <Input label="Tên thuốc *" placeholder="Vitamin D3" value={form.medication_name} onChange={e => setForm(f => ({ ...f, medication_name: e.target.value }))} autoFocus />
          <Input label="Liều lượng" placeholder="1 viên / lần" value={form.dosage} onChange={e => setForm(f => ({ ...f, dosage: e.target.value }))} />
          <Input label="Giờ nhắc (cách nhau dấu phẩy)" placeholder="08:00, 20:00" value={form.reminder_times} onChange={e => setForm(f => ({ ...f, reminder_times: e.target.value }))} />
          <Input label="Ngày bắt đầu" type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} />
          <Textarea label="Ghi chú" placeholder="Uống sau bữa ăn..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowAdd(false)} className="flex-1">Huỷ</Button>
            <Button onClick={handleAdd} loading={saving} className="flex-1">Thêm</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
