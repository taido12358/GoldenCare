import { layoutTree } from './treeLayout'
import { palette } from '../config/theme'

/**
 * In gia phả (TASK-047) — sinh HTML tĩnh ở CLIENT để in/lưu PDF bằng hộp thoại in của trình duyệt (dữ liệu không đi ra dịch vụ ngoài).
 * Hai kiểu: "sổ gia phả" (danh sách theo đời) và "sơ đồ cây" (SVG vừa trang). Mọi chuỗi người dùng nhập đều được thoát HTML.
 * Hàm thuần — test ở server/tests/printTree.test.ts. Dữ liệu người đã được server che theo quyền người xem.
 */
export interface PrintPerson { id: string; display_name: string; gender: string; birth_date: string | null; death_date: string | null; is_deceased: boolean; death_lunar_day?: number | null; death_lunar_month?: number | null }
export interface PrintData {
  group_name: string
  persons: PrintPerson[]
  parents: Array<{ child_id: string; parent_id: string; kind: string }>
  unions: Array<{ id: string; person_a_id: string; person_b_id: string; started_at: string | null; ended_at: string | null; end_reason: string | null }>
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

const year = (d: string | null | undefined): string => (d ? d.slice(0, 4) : '')
export function lifeText(p: PrintPerson): string {
  const b = year(p.birth_date); const d = year(p.death_date)
  if (b && d) return `${b} – ${d}`
  if (b && p.is_deceased) return `${b} – ?`
  if (b) return `sinh ${b}`
  if (d) return `mất ${d}`
  return p.is_deceased ? 'đã mất' : ''
}

/** Đời (1 = đời đầu): người không có cha mẹ = 1; còn lại = 1 + max(đời cha mẹ); vợ/chồng không cha mẹ cùng đời bạn đời. Chịu được dữ liệu vòng lặp. */
export function generationsOf(data: PrintData): Map<string, number> {
  const parentsOf = new Map<string, string[]>()
  for (const e of data.parents) { const a = parentsOf.get(e.child_id); if (a) a.push(e.parent_id); else parentsOf.set(e.child_id, [e.parent_id]) }
  const gen = new Map<string, number>(); const visiting = new Set<string>()
  const depth = (id: string): number => {
    const k = gen.get(id); if (k !== undefined) return k
    if (visiting.has(id)) return 1
    visiting.add(id)
    const ps = parentsOf.get(id) ?? []
    const v = ps.length ? 1 + Math.max(...ps.map(depth)) : 1
    visiting.delete(id); gen.set(id, v); return v
  }
  for (const p of data.persons) depth(p.id)
  for (const u of data.unions) for (const [a, b] of [[u.person_a_id, u.person_b_id], [u.person_b_id, u.person_a_id]] as const) {
    if (!(parentsOf.get(a)?.length) && parentsOf.get(b)?.length) gen.set(a, gen.get(b) as number)
  }
  return gen
}

const STYLE = `
  @page { size: A4 portrait; margin: 16mm }
  body { font-family: 'Segoe UI', Roboto, Arial, sans-serif; color: #222; line-height: 1.45 }
  h1 { font-size: 22pt; margin: 0 0 4pt } .sub { color: #666; font-size: 10pt; margin-bottom: 14pt }
  h2 { font-size: 14pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid ${palette.primary.DEFAULT}; break-after: avoid }
  .p { break-inside: avoid; margin: 0 0 7pt; font-size: 11pt } .p b { font-size: 12pt } .meta { color: #555; font-size: 10pt }
  .dead::before { content: '† ' } @media print { .noprint { display: none } }
  .bar { position: sticky; top: 0; background: #fff; padding: 8pt 0; border-bottom: 1px solid #ddd; margin-bottom: 10pt }
  .bar button { font-size: 11pt; padding: 6pt 14pt; border: 0; border-radius: 8pt; background: ${palette.primary.DEFAULT}; color: ${palette.onPrimary}; cursor: pointer }`

/** "Sổ gia phả": danh sách theo đời, mỗi người kèm cha mẹ và vợ/chồng. */
export function buildBookHtml(data: PrintData, today: string): string {
  const byId = new Map(data.persons.map(p => [p.id, p] as const))
  const gen = generationsOf(data)
  const spouses = new Map<string, string[]>(); const parentNames = new Map<string, string[]>()
  for (const u of data.unions) {
    const a = byId.get(u.person_a_id); const b = byId.get(u.person_b_id); if (!a || !b) continue
    const note = u.end_reason === 'divorce' ? ' (đã ly hôn)' : ''
    ;(spouses.get(a.id) ?? spouses.set(a.id, []).get(a.id)!).push(b.display_name + note)
    ;(spouses.get(b.id) ?? spouses.set(b.id, []).get(b.id)!).push(a.display_name + note)
  }
  for (const e of data.parents) { const p = byId.get(e.parent_id); if (!p) continue; const lab = e.kind === 'adopted' ? `${p.display_name} (cha/mẹ nuôi)` : e.kind === 'step' ? `${p.display_name} (cha/mẹ kế)` : p.display_name; (parentNames.get(e.child_id) ?? parentNames.set(e.child_id, []).get(e.child_id)!).push(lab) }
  const byGen = new Map<number, PrintPerson[]>()
  for (const p of data.persons) { const g = gen.get(p.id) ?? 1; const a = byGen.get(g); if (a) a.push(p); else byGen.set(g, [p]) }
  const sections = [...byGen.keys()].sort((a, b) => a - b).map(g => {
    const people = (byGen.get(g) as PrintPerson[]).slice().sort((a, b) => (a.birth_date ?? '9999').localeCompare(b.birth_date ?? '9999') || a.display_name.localeCompare(b.display_name, 'vi'))
    const rows = people.map(p => {
      const meta = [lifeText(p), p.is_deceased && p.death_lunar_day && p.death_lunar_month ? `giỗ ${p.death_lunar_day}/${p.death_lunar_month} âm lịch` : '', parentNames.get(p.id)?.length ? `con của ${parentNames.get(p.id)!.join(' và ')}` : '', spouses.get(p.id)?.length ? `vợ/chồng: ${spouses.get(p.id)!.join(', ')}` : ''].filter(Boolean).map(esc).join(' · ')
      return `<div class="p"><b class="${p.is_deceased ? 'dead' : ''}">${esc(p.display_name)}</b>${meta ? `<div class="meta">${meta}</div>` : ''}</div>`
    }).join('')
    return `<h2>Đời thứ ${g}</h2>${rows}`
  }).join('')
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Gia phả ${esc(data.group_name)}</title><style>${STYLE}</style></head><body>
<div class="bar noprint"><button onclick="window.print()">In / Lưu PDF</button></div>
<h1>Gia phả ${esc(data.group_name)}</h1><div class="sub">${data.persons.length} người · xuất ngày ${esc(today)}</div>${sections}</body></html>`
}

/** "Sơ đồ cây": SVG vừa một trang A3 ngang (thẻ chỉ có tên + năm; nhiều gốc xếp cạnh nhau). */
export function buildDiagramHtml(data: PrintData, today: string): string {
  const layout = layoutTree({
    persons: data.persons.map(p => ({ id: p.id, gender: p.gender, birthKey: p.birth_date })),
    parents: data.parents, unions: data.unions,
    rootId: data.persons[0]?.id ?? '', rootIds: rootsOf(data), direction: 'descendants',
    options: { cardW: 150, cardH: 46, levelGap: 54, spouseGap: 18, siblingGap: 14, groupGap: 22 },
  })
  const byId = new Map(data.persons.map(p => [p.id, p] as const))
  const cards = layout.nodes.map(n => {
    const p = byId.get(n.personId); if (!p) return ''
    const name = p.display_name.length > 22 ? p.display_name.slice(0, 21) + '…' : p.display_name
    const stroke = p.gender === 'male' ? '#0ea5e9' : p.gender === 'female' ? '#fb7185' : '#a8a29e'
    return `<g opacity="${n.ghost ? 0.55 : 1}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="6" fill="#fff" stroke="${stroke}" stroke-width="1.5"${n.ghost ? ' stroke-dasharray="4 3"' : ''}/>` +
      `<text x="${n.x + 7}" y="${n.y + 19}" font-size="12" font-weight="700" fill="#111">${p.is_deceased ? '† ' : ''}${esc(name)}</text>` +
      `<text x="${n.x + 7}" y="${n.y + 36}" font-size="10.5" fill="#555">${esc(lifeText(p))}</text></g>`
  }).join('')
  const lines = layout.edges.map(e => `<path d="${e.d}" fill="none" stroke="${e.kind === 'union' ? palette.primary.DEFAULT : '#999'}" stroke-width="${e.kind === 'union' ? 1.8 : 1.2}"${e.secondary || e.ended ? ' stroke-dasharray="4 3"' : ''}/>`).join('')
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Sơ đồ ${esc(data.group_name)}</title><style>${STYLE.replace('A4 portrait', 'A3 landscape')} svg{width:100%;height:auto}</style></head><body>
<div class="bar noprint"><button onclick="window.print()">In / Lưu PDF</button></div>
<h1>Sơ đồ dòng họ ${esc(data.group_name)}</h1><div class="sub">${data.persons.length} người · xuất ngày ${esc(today)}</div>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.max(1, Math.ceil(layout.width))} ${Math.max(1, Math.ceil(layout.height))}" font-family="Segoe UI, Roboto, Arial, sans-serif">${lines}${cards}</svg></body></html>`
}

/** Mọi gốc (người không có cha mẹ), nhiều hậu duệ nhất trước — cho bố cục nhiều gốc. */
export function rootsOf(data: PrintData): string[] {
  const hasParent = new Set(data.parents.map(e => e.child_id))
  const kids = new Map<string, string[]>()
  for (const e of data.parents) { const a = kids.get(e.parent_id); if (a) a.push(e.child_id); else kids.set(e.parent_id, [e.child_id]) }
  const count = (id: string): number => { const seen = new Set<string>(); const st = [id]; while (st.length) for (const c of kids.get(st.pop() as string) ?? []) if (!seen.has(c)) { seen.add(c); st.push(c) } return seen.size }
  return data.persons.filter(p => !hasParent.has(p.id)).map(p => ({ id: p.id, n: count(p.id) })).sort((a, b) => b.n - a.n).map(x => x.id)
}

/** Mở sẵn cửa sổ trống NGAY trong thao tác bấm nút (sau khi chờ mạng, trình duyệt sẽ chặn pop-up). null = bị chặn. */
export function openBlankWindow(): Window | null {
  const w = window.open('', '_blank')
  if (w) { w.document.open(); w.document.write('<!doctype html><meta charset="utf-8"><title>Đang chuẩn bị…</title><p style="font-family:sans-serif;padding:24px">Đang chuẩn bị bản in…</p>'); w.document.close() }
  return w
}

export function writeToWindow(w: Window, html: string): void {
  w.document.open(); w.document.write(html); w.document.close()
}
