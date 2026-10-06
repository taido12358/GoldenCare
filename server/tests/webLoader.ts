import fs from 'fs'
import path from 'path'
import Module from 'module'
import ts from 'typescript'

/**
 * Nạp một module THUẦN của web (web/src/**) vào test của server. web/package.json có "type":"module" nên ts-node không require()
 * trực tiếp được → biên dịch sang CommonJS tại chỗ; import tương đối giữa các module web cũng được nạp qua chính hàm này.
 */
const cache = new Map<string, unknown>()
export function loadWebModule<T>(file: string): T {
  const full = path.resolve(file)
  if (cache.has(full)) return cache.get(full) as T
  const js = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const m = new Module(full) as Module & { _compile(code: string, filename: string): void }
  m.filename = full
  m.require = ((id: string): unknown => {
    if (id.startsWith('.')) {
      const base = path.resolve(path.dirname(full), id)
      const cand = [base + '.ts', path.join(base, 'index.ts')].find(f => fs.existsSync(f))
      if (cand) return loadWebModule(cand)
    }
    return require(id)
  }) as NodeRequire
  cache.set(full, m.exports)
  m._compile(js, full)
  cache.set(full, m.exports)
  return m.exports as T
}
