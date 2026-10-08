import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'path'
import { loadWebModule } from './webLoader'
import type * as LT from '../../web/src/utils/lifeText'

const { lifeText } = loadWebModule<typeof LT>(path.resolve(__dirname, '../../web/src/utils/lifeText.ts'))
const NOW = 2026

test('lifeText: người còn sống → "năm – nay · N tuổi"; ngày đầy đủ hay chỉ năm đều dùng năm', () => {
  assert.equal(lifeText({ birth_date: '1950' }, NOW), '1950 – nay · 76 tuổi')
  assert.equal(lifeText({ birth_date: '1950-03-12', is_deceased: false }, NOW), '1950 – nay · 76 tuổi')
})

test('lifeText: người đã mất → "sinh – mất · thọ N"; thiếu dữ liệu thì không bịa số', () => {
  assert.equal(lifeText({ birth_date: '1930', death_date: '2005', is_deceased: true }, NOW), '1930 – 2005 · thọ 75')
  assert.equal(lifeText({ birth_date: '1930', is_deceased: true }, NOW), '1930 – ?')
  assert.equal(lifeText({ death_date: '2005', is_deceased: true }, NOW), 'mất 2005')
  assert.equal(lifeText({ is_deceased: true }, NOW), 'Đã mất')
  assert.equal(lifeText({ birth_date: '1930', death_date: '2005' }, NOW), '1930 – 2005 · thọ 75', 'có ngày mất ⇒ coi là đã mất dù cờ chưa đặt')
})

test('lifeText: dữ liệu rỗng/sai → chuỗi rỗng, không NaN; năm mất trước năm sinh không in tuổi âm', () => {
  assert.equal(lifeText({}, NOW), '')
  assert.equal(lifeText({ birth_date: 'abcd' }, NOW), '')
  assert.equal(lifeText({ birth_date: '2000', death_date: '1990', is_deceased: true }, NOW), '2000 – 1990')
  assert.equal(lifeText({ birth_date: '2030' }, NOW), '2030', 'sinh ở tương lai: không in tuổi âm')
})
