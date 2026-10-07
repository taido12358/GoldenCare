import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import path from 'path'

// Tài liệu OpenAPI không được lệch khỏi code: mọi route cây phải có (đường dẫn + phương thức) trong docs/api/openapi/openapi.yaml.
const FILES: Array<[string, string]> = [
  ['familyTree.ts', '/family-groups'], ['familyTreeRelations.ts', '/family-groups'], ['familyTreeClaims.ts', '/family-groups'],
  ['familyTreeImport.ts', '/family-groups'], ['memoryPersons.ts', '/families'],
]
const yaml = fs.readFileSync(path.resolve(__dirname, '../../docs/api/openapi/openapi.yaml'), 'utf8').replace(/\r\n/g, '\n')

/** Cắt khối của một đường dẫn: từ dòng "  /path:" tới dòng "  /path khác:" kế tiếp. */
function block(p: string): string | null {
  const start = yaml.indexOf(`\n  ${p}:\n`)
  if (start < 0) return null
  const rest = yaml.slice(start + 1)
  const next = rest.slice(2).search(/\n  \/[^\n]*:\n/)
  return next < 0 ? rest : rest.slice(0, next + 2)
}

test('mọi route cây (41) đều có trong OpenAPI với đúng phương thức', () => {
  const missing: string[] = []; let n = 0
  for (const [file, base] of FILES) {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/routes', file), 'utf8')
    for (const m of src.matchAll(/router\.(get|post|put|patch|delete)\(\s*['`]([^'`]+)['`]/g)) {
      const modes = m[2].includes('${mode}') ? ['add-parent', 'add-child', 'add-spouse', 'add-sibling'] : [null]
      for (const mode of modes) {
        n++
        const route = base + (mode ? m[2].replace('${mode}', mode) : m[2]).replace(/:([A-Za-z]+)/g, '{$1}')
        const b = block(route)
        if (!b || !new RegExp(`\n    ${m[1]}:\n`).test(b)) missing.push(`${m[1].toUpperCase()} ${route}`)
      }
    }
  }
  assert.deepEqual(missing, [], 'route thiếu trong openapi.yaml')
  assert.ok(n >= 41, `đếm được ${n} route`)
})
