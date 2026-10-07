import { normName } from './import'
import type { ImportPlan, ExistingPerson, Issue, PlannedPerson, PlannedEdge, PlannedUnion } from './import'
import { normalizePair } from './relations'

/**
 * GEDCOM 5.5.1 (UTF-8) — xuất/nhập cây dòng họ (TASK-047). Module THUẦN, không DB, không thư viện ngoài (không `eval`).
 *  - Xuất: INDI (NAME/GIVN/SURN, SEX, BIRT/DEAT + DATE, NOTE có âm lịch + tiểu sử), FAM (HUSB/WIFE/CHIL, MARR/DIV, PEDI cho con nuôi/kế).
 *  - Nhập: phân tích dòng "cấp [@xref@] TAG [giá trị]" (CONT/CONC nối dòng), ngày GEDCOM → ngày không đầy đủ; bỏ qua thẻ lạ.
 * Ngày thiếu/âm lịch: ngày dương xuất thành "1950"/"MAR 1950"/"5 MAR 1950"; âm lịch ghi vào NOTE (GEDCOM không có lịch âm chuẩn).
 */
export const MAX_GEDCOM_CHARS = 5_000_000
export const MAX_GEDCOM_PERSONS = 5000

export interface GPerson {
  id: string; display_name: string; family_name: string; given_name: string; gender: string
  birth_date: string | null; death_date: string | null; is_deceased: boolean
  birth_lunar: string | null; death_lunar: string | null; burial_place: string | null; bio: string | null
}
export interface GParent { child_id: string; parent_id: string; kind: string }
export interface GUnionIn { id: string; person_a_id: string; person_b_id: string; started_at: string | null; ended_at: string | null; end_reason: string | null }

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' → ngày GEDCOM. */
export function toGedDate(d: string | null | undefined): string | null {
  if (!d) return null
  const [y, m, day] = d.split('-')
  if (!/^\d{4}$/.test(y ?? '')) return null
  if (!m) return y
  const mi = Number(m)
  if (mi < 1 || mi > 12) return y
  return day ? `${Number(day)} ${MONTHS[mi - 1]} ${y}` : `${MONTHS[mi - 1]} ${y}`
}

/** Ngày GEDCOM (kể cả "ABT 1950", "BET 1940 AND 1950", "5 MAR 1950") → 'YYYY[-MM[-DD]]' hoặc null. Lấy năm đầu tiên nếu là khoảng. */
export function fromGedDate(raw: string | null | undefined): string | null {
  if (!raw) return null
  const t = raw.toUpperCase().replace(/^(ABT|ABOUT|CAL|EST|BEF|AFT|FROM|TO|BET|INT)\.?\s+/, '').split(/\s+AND\s+|\s+TO\s+/)[0].trim()
  let m = /^(\d{1,2})\s+([A-Z]{3})\s+(\d{4})$/.exec(t)
  if (m) { const mi = MONTHS.indexOf(m[2]); return mi >= 0 && Number(m[1]) >= 1 && Number(m[1]) <= 31 ? `${m[3]}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : m[3] }
  m = /^([A-Z]{3})\s+(\d{4})$/.exec(t)
  if (m) { const mi = MONTHS.indexOf(m[1]); return mi >= 0 ? `${m[2]}-${String(mi + 1).padStart(2, '0')}` : m[2] }
  m = /^(\d{4})$/.exec(t)
  return m ? m[1] : null
}

const clean = (s: string): string => s.replace(/[\r\n]+/g, ' ').replace(/@/g, '@@')
/** Một dòng giá trị dài → CONC cho dòng ≤ 240 ký tự, xuống dòng thật → CONT. */
function pushValue(out: string[], level: number, tag: string, value: string): void {
  const lines = value.replace(/\r\n?/g, '\n').split('\n')
  lines.forEach((ln, li) => {
    const head = li === 0 ? `${level} ${tag} ` : `${level + 1} CONT `
    let rest = clean(ln)
    let first = true
    do {
      const room = 240 - head.length
      const chunk = rest.slice(0, Math.max(1, room)); rest = rest.slice(chunk.length)
      out.push(first ? head + chunk : `${level + 1} CONC ${chunk}`)
      first = false
    } while (rest.length)
  })
}

export function exportGedcom(people: GPerson[], parents: GParent[], unions: GUnionIn[], meta: { groupName: string; today: string }): string {
  const out: string[] = ['0 HEAD', '1 SOUR GoldenMemories', '2 NAME Golden Memories — Cây dòng họ', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', `1 DATE ${toGedDate(meta.today) ?? ''}`]
  pushValue(out, 1, 'NOTE', `Dòng họ: ${meta.groupName}`)
  const ix = new Map(people.map((p, i) => [p.id, `@I${i + 1}@`] as const))
  const byId = new Map(people.map(p => [p.id, p] as const))

  // Gia đình (FAM): mỗi cặp vợ/chồng + các nhóm cha/mẹ chung của con
  interface Fam { husb: string | null; wife: string | null; children: Array<{ id: string; kinds: string[] }>; union: GUnionIn | null }
  const fams: Fam[] = []
  const famKey = new Map<string, Fam>()
  const roleOf = (a: string, b: string | null): { husb: string | null; wife: string | null } => {
    const pa = byId.get(a); const pb = b ? byId.get(b) : undefined
    if (!pb) return pa?.gender === 'female' ? { husb: null, wife: a } : { husb: a, wife: null }
    if (pa?.gender === 'female' && pb.gender !== 'female') return { husb: b, wife: a }
    if (pb.gender === 'female' && pa?.gender !== 'female') return { husb: a, wife: b }
    if (pa?.gender === 'male' || pb.gender !== 'male') return { husb: a, wife: b }
    return { husb: b, wife: a }
  }
  const keyOf = (a: string, b: string | null): string => (b ? [a, b].sort().join('|') : a)
  for (const u of unions) {
    if (!ix.has(u.person_a_id) || !ix.has(u.person_b_id)) continue
    const f: Fam = { ...roleOf(u.person_a_id, u.person_b_id), children: [], union: u }
    fams.push(f); famKey.set(keyOf(u.person_a_id, u.person_b_id), f)
  }
  const kidsOf = new Map<string, GParent[]>()
  for (const e of parents) if (ix.has(e.child_id) && ix.has(e.parent_id)) { const a = kidsOf.get(e.child_id); if (a) a.push(e); else kidsOf.set(e.child_id, [e]) }
  for (const [child, edges] of kidsOf) {
    const ps = edges.slice(0, 2).map(e => e.parent_id)
    const k = keyOf(ps[0], ps[1] ?? null)
    let f = famKey.get(k)
    if (!f) { f = { ...roleOf(ps[0], ps[1] ?? null), children: [], union: null }; fams.push(f); famKey.set(k, f) }
    f.children.push({ id: child, kinds: edges.slice(0, 2).map(e => e.kind) })
  }
  const famId = new Map(fams.map((f, i) => [f, `@F${i + 1}@`] as const))
  const famsOf = new Map<string, string[]>(); const famcOf = new Map<string, Array<{ fam: string; pedi: string | null }>>()
  for (const f of fams) {
    for (const pid of [f.husb, f.wife]) if (pid) { const a = famsOf.get(pid); if (a) a.push(famId.get(f)!); else famsOf.set(pid, [famId.get(f)!]) }
    for (const c of f.children) {
      const pedi = c.kinds.every(k => k === 'biological') ? null : c.kinds.includes('adopted') ? 'adopted' : 'foster'
      const a = famcOf.get(c.id); if (a) a.push({ fam: famId.get(f)!, pedi }); else famcOf.set(c.id, [{ fam: famId.get(f)!, pedi }])
    }
  }

  for (const p of people) {
    out.push(`0 ${ix.get(p.id)} INDI`)
    const given = clean(p.given_name || p.display_name); const sur = clean(p.family_name)
    out.push(`1 NAME ${given} /${sur}/`)
    if (p.given_name) out.push(`2 GIVN ${given}`)
    if (sur) out.push(`2 SURN ${sur}`)
    if (p.display_name && p.display_name !== `${p.family_name} ${p.given_name}`.trim()) pushValue(out, 2, 'NICK', p.display_name)
    out.push(`1 SEX ${p.gender === 'male' ? 'M' : p.gender === 'female' ? 'F' : 'U'}`)
    const bd = toGedDate(p.birth_date)
    if (bd) { out.push('1 BIRT'); out.push(`2 DATE ${bd}`) }
    const dd = toGedDate(p.death_date)
    if (p.is_deceased || dd) { out.push(dd ? '1 DEAT' : '1 DEAT Y'); if (dd) out.push(`2 DATE ${dd}`); if (p.burial_place) pushValue(out, 2, 'PLAC', p.burial_place) }
    const notes = [p.birth_lunar ? `Sinh (âm lịch): ${p.birth_lunar}` : '', p.death_lunar ? `Giỗ (âm lịch): ${p.death_lunar}` : '', p.bio ?? ''].filter(Boolean).join('\n')
    if (notes) pushValue(out, 1, 'NOTE', notes)
    for (const c of famcOf.get(p.id) ?? []) { out.push(`1 FAMC ${c.fam}`); if (c.pedi) out.push(`2 PEDI ${c.pedi}`) }
    for (const s of famsOf.get(p.id) ?? []) out.push(`1 FAMS ${s}`)
  }
  for (const f of fams) {
    out.push(`0 ${famId.get(f)} FAM`)
    if (f.husb) out.push(`1 HUSB ${ix.get(f.husb)}`)
    if (f.wife) out.push(`1 WIFE ${ix.get(f.wife)}`)
    for (const c of f.children) out.push(`1 CHIL ${ix.get(c.id)}`)
    if (f.union) {
      const md = toGedDate(f.union.started_at)
      if (md) { out.push('1 MARR'); out.push(`2 DATE ${md}`) }
      if (f.union.end_reason === 'divorce') { out.push('1 DIV Y'); const ed = toGedDate(f.union.ended_at); if (ed) out.push(`2 DATE ${ed}`) }
    }
  }
  out.push('0 TRLR')
  return out.join('\r\n') + '\r\n'
}

// ── Nhập ─────────────────────────────────────────────────────────────────────
export interface GedIssue { line: number; level: 'error' | 'warning'; message: string }
export interface GedPerson { xref: string; line: number; name: string; given: string; surname: string; gender: 'male' | 'female' | 'unknown'; birth: string | null; death: string | null; deceased: boolean; burial: string | null; notes: string; famc: Array<{ fam: string; pedi: string | null }> }
export interface GedFam { xref: string; line: number; husb: string | null; wife: string | null; children: string[]; marriage: string | null; divorced: boolean; divorceDate: string | null }
export interface GedResult { persons: GedPerson[]; fams: GedFam[]; issues: GedIssue[] }

interface Rec { level: number; xref: string | null; tag: string; value: string; line: number }

function tokenize(text: string, issues: GedIssue[]): Rec[] {
  const recs: Rec[] = []
  const lines = text.replace(/^﻿/, '').split(/\r\n|\r|\n/)
  lines.forEach((raw, i) => {
    const line = raw.replace(/^\s+/, '')
    if (!line.trim()) return
    const m = /^(\d{1,2})\s+(?:(@[^@\s]+@)\s+)?([A-Za-z0-9_]+)(?:\s(.*))?$/.exec(line.replace(/\s+$/, ''))
    if (!m) { issues.push({ line: i + 1, level: 'warning', message: 'Dòng không đúng định dạng GEDCOM — đã bỏ qua' }); return }
    recs.push({ level: Number(m[1]), xref: m[2] ?? null, tag: m[3].toUpperCase(), value: (m[4] ?? '').replace(/@@/g, '@'), line: i + 1 })
  })
  // CONT/CONC nối vào bản ghi ngay trước
  const merged: Rec[] = []
  for (const r of recs) {
    const prev = merged[merged.length - 1]
    if (prev && (r.tag === 'CONT' || r.tag === 'CONC') && r.level === prev.level + 1) prev.value += (r.tag === 'CONT' ? '\n' : '') + r.value
    else merged.push({ ...r })
  }
  return merged
}

const clamp = (s: string, n: number): string => s.slice(0, n)

export function parseGedcom(text: string): GedResult {
  const issues: GedIssue[] = []
  if (text.length > MAX_GEDCOM_CHARS) return { persons: [], fams: [], issues: [{ line: 0, level: 'error', message: `Tệp quá lớn (tối đa ${MAX_GEDCOM_CHARS / 1_000_000} MB)` }] }
  const recs = tokenize(text, issues)
  if (!recs.some(r => r.level === 0 && r.tag === 'HEAD')) issues.push({ line: 1, level: 'error', message: 'Không phải tệp GEDCOM (thiếu HEAD)' })
  const persons: GedPerson[] = []; const fams: GedFam[] = []
  let i = 0
  while (i < recs.length) {
    const r = recs[i]
    if (r.level !== 0) { i++; continue }
    let j = i + 1
    while (j < recs.length && recs[j].level > 0) j++
    const body = recs.slice(i + 1, j)
    if (r.tag === 'INDI' && r.xref) {
      const p: GedPerson = { xref: r.xref, line: r.line, name: '', given: '', surname: '', gender: 'unknown', birth: null, death: null, deceased: false, burial: null, notes: '', famc: [] }
      let section = ''; let sectionLevel = 1
      for (const b of body) {
        if (b.level === 1) {
          section = b.tag; sectionLevel = 1
          if (b.tag === 'NAME' && !p.name) { const nm = /^([^/]*)\/?([^/]*)\/?\s*(.*)$/.exec(b.value); p.given = (nm?.[1] ?? b.value).trim(); p.surname = (nm?.[2] ?? '').trim(); p.name = `${p.surname} ${p.given}`.trim() || b.value.trim() }
          else if (b.tag === 'SEX') p.gender = b.value.trim().toUpperCase() === 'M' ? 'male' : b.value.trim().toUpperCase() === 'F' ? 'female' : 'unknown'
          else if (b.tag === 'DEAT') { p.deceased = true }
          else if (b.tag === 'NOTE') p.notes += (p.notes ? '\n' : '') + b.value
          else if (b.tag === 'FAMC') p.famc.push({ fam: b.value.trim(), pedi: null })
        } else if (b.level === 2) {
          if (section === 'NAME' && b.tag === 'GIVN' && b.value.trim()) p.given = b.value.trim()
          else if (section === 'NAME' && b.tag === 'SURN' && b.value.trim()) p.surname = b.value.trim()
          else if (section === 'BIRT' && b.tag === 'DATE') p.birth = fromGedDate(b.value)
          else if (section === 'DEAT' && b.tag === 'DATE') p.death = fromGedDate(b.value)
          else if (section === 'DEAT' && b.tag === 'PLAC') p.burial = clamp(b.value, 255)
          else if (section === 'FAMC' && b.tag === 'PEDI' && p.famc.length) p.famc[p.famc.length - 1].pedi = b.value.trim().toLowerCase()
        }
        void sectionLevel
      }
      if (p.surname || p.given) p.name = `${p.surname} ${p.given}`.trim()
      if (!p.name) issues.push({ line: r.line, level: 'error', message: `Người ${r.xref} không có tên` })
      persons.push(p)
    } else if (r.tag === 'FAM' && r.xref) {
      const f: GedFam = { xref: r.xref, line: r.line, husb: null, wife: null, children: [], marriage: null, divorced: false, divorceDate: null }
      let section = ''
      for (const b of body) {
        if (b.level === 1) {
          section = b.tag
          if (b.tag === 'HUSB') f.husb = b.value.trim(); else if (b.tag === 'WIFE') f.wife = b.value.trim(); else if (b.tag === 'CHIL') f.children.push(b.value.trim())
          else if (b.tag === 'DIV') f.divorced = true
        } else if (b.level === 2 && b.tag === 'DATE') { if (section === 'MARR') f.marriage = fromGedDate(b.value); else if (section === 'DIV') f.divorceDate = fromGedDate(b.value) }
      }
      fams.push(f)
    }
    i = j
  }
  if (persons.length > MAX_GEDCOM_PERSONS) issues.push({ line: 0, level: 'error', message: `Tối đa ${MAX_GEDCOM_PERSONS} người mỗi lần nhập (tệp có ${persons.length})` })
  if (!persons.length && !issues.some(x => x.level === 'error')) issues.push({ line: 0, level: 'error', message: 'Tệp không có người nào' })
  return { persons, fams, issues }
}

export { normName }

// ── GEDCOM → kế hoạch nhập (dùng chung kiểm tra ràng buộc/gộp người đã có với nhập bảng dán) ─────────────────────────

const PEDI: Record<string, 'biological' | 'adopted' | 'step'> = { birth: 'biological', adopted: 'adopted', foster: 'step', sealing: 'step' }
const fullDay = (d: string | null): string | null => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null)

/** Người trùng ĐÚNG MỘT người đã có (cùng tên, năm sinh không mâu thuẫn) được gộp; khoá nút = `g<chỉ số>` hoặc id người đã có. */
export function planFromGedcom(g: GedResult, existing: ExistingPerson[]): ImportPlan {
  const issues: Issue[] = g.issues.map(i => ({ line: i.line, level: i.level, message: i.message }))
  const keyOf = new Map<string, string>() // xref → khoá nút
  const persons: PlannedPerson[] = []
  g.persons.forEach((p, idx) => {
    const year = p.birth ? Number(p.birth.slice(0, 4)) : null
    const n = normName(p.name)
    const cands = existing.filter(e => normName(e.display_name) === n && (year === null || e.birth_year === null || e.birth_year === year))
    if (cands.length === 1) { keyOf.set(p.xref, cands[0].id); issues.push({ line: p.line, level: 'warning', message: `Gộp “${p.name}” với người đã có trong cây (không tạo bản mới)` }); return }
    if (cands.length > 1) issues.push({ line: p.line, level: 'warning', message: `“${p.name}” trùng tên với ${cands.length} người đã có — sẽ tạo người mới` })
    const key = `g${idx}`; keyOf.set(p.xref, key)
    persons.push({
      key, line: p.line, name: p.name.slice(0, 160), gender: p.gender, birth: year, death: p.death ? Number(p.death.slice(0, 4)) : null,
      birthFull: p.birth, deathFull: p.death, deceased: p.deceased || !!p.death, burial: p.burial, bio: p.notes ? p.notes.slice(0, 5000) : null,
    })
  })
  const gender = new Map(persons.map(p => [p.key, p] as const))
  const parents: PlannedEdge[] = []; const unions: PlannedUnion[] = []; const seen = new Set<string>()
  const pediOf = (child: GedPerson | undefined, fam: string): 'biological' | 'adopted' | 'step' => PEDI[child?.famc.find(c => c.fam === fam)?.pedi ?? 'birth'] ?? 'biological'
  const byXref = new Map(g.persons.map(p => [p.xref, p] as const))
  for (const f of g.fams) {
    const husb = f.husb ? keyOf.get(f.husb) : undefined; const wife = f.wife ? keyOf.get(f.wife) : undefined
    if (f.husb && !husb) issues.push({ line: f.line, level: 'warning', message: `Gia đình ${f.xref}: không tìm thấy chồng ${f.husb}` })
    if (f.wife && !wife) issues.push({ line: f.line, level: 'warning', message: `Gia đình ${f.xref}: không tìm thấy vợ ${f.wife}` })
    const hp = husb ? gender.get(husb) : undefined; if (hp && hp.gender === 'unknown') hp.gender = 'male'
    const wp = wife ? gender.get(wife) : undefined; if (wp && wp.gender === 'unknown') wp.gender = 'female'
    if (husb && wife && husb !== wife) {
      const [a, b] = normalizePair(husb, wife)
      if (!seen.has(`${a}|${b}`)) { seen.add(`${a}|${b}`); unions.push({ aKey: a, bKey: b, line: f.line, startedAt: fullDay(f.marriage), endedAt: f.divorced ? fullDay(f.divorceDate) : null, endReason: f.divorced ? 'divorce' : null }) }
    }
    for (const c of f.children) {
      const ck = keyOf.get(c)
      if (!ck) { issues.push({ line: f.line, level: 'warning', message: `Gia đình ${f.xref}: không tìm thấy con ${c}` }); continue }
      const kind = pediOf(byXref.get(c), f.xref)
      for (const pk of [husb, wife]) if (pk) parents.push({ childKey: ck, parentKey: pk, line: f.line, kind })
    }
  }
  return { persons, parents, unions, issues }
}
