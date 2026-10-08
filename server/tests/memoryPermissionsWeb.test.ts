import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'path'
import { loadWebModule } from './webLoader'
import type * as MP from '../../web/src/utils/memoryPermissions'

/** Quy tắc hiển thị của giao diện phải KHỚP server (memoryPermissions.test.ts). Ma trận đầy đủ vai trò tài khoản × vai trò gia đình. */
const mp = loadWebModule<typeof MP>(path.resolve(__dirname, '../../web/src/utils/memoryPermissions.ts'))
const FAM = 'f1'
const mem = { family_id: FAM, created_by: { id: 'owner' } }
const fam = (my_role: string) => ({ id: FAM, my_role })
const u = (id: string, role: string) => ({ id, role })

test('canComment: chỉ Con cháu/Bố mẹ; ông bà theo vai trò TÀI KHOẢN hoặc vai trò GIA ĐÌNH đều bị ẩn (kể cả ông bà tự tạo gia đình = admin)', () => {
  assert.equal(mp.canComment(u('a', 'grandchild'), fam('member')), true)
  assert.equal(mp.canComment(u('a', 'parent'), fam('member')), true)
  assert.equal(mp.canComment(u('a', 'grandchild'), fam('admin')), true)
  assert.equal(mp.canComment(u('a', 'elder'), fam('elder')), false)
  assert.equal(mp.canComment(u('a', 'elder'), fam('admin')), false, 'ông bà tự tạo gia đình')
  assert.equal(mp.canComment(u('a', 'grandchild'), fam('elder')), false, 'con cháu bị đổi vai trò gia đình thành elder')
  assert.equal(mp.canComment(null, fam('member')), false)
  assert.equal(mp.canComment(u('a', 'grandchild'), null), false)
})

test('canEditMemory / canDeleteMemory: người tạo hoặc admin cùng gia đình; thành viên thường ✗; ông bà không thấy nút xoá; kỷ niệm nhánh khác ✗', () => {
  assert.equal(mp.canDeleteMemory(u('owner', 'grandchild'), fam('member'), mem), true)
  assert.equal(mp.canDeleteMemory(u('x', 'grandchild'), fam('admin'), mem), true, 'quản trị xoá được của người khác')
  assert.equal(mp.canDeleteMemory(u('x', 'grandchild'), fam('member'), mem), false)
  assert.equal(mp.canDeleteMemory(u('owner', 'elder'), fam('elder'), mem), false, 'ông bà: ẩn nút xoá dù là người tạo')
  assert.equal(mp.canEditMemory(u('owner', 'elder'), fam('elder'), mem), true, 'nhưng vẫn sửa được kỷ niệm của mình')
  assert.equal(mp.canDeleteMemory(u('x', 'grandchild'), fam('admin'), { ...mem, family_id: 'khac' }), false, 'kỷ niệm dòng họ của nhánh khác')
  assert.equal(mp.canDeleteMemory(u('x', 'grandchild'), fam('admin'), { created_by: { id: 'owner' } }), false, 'thiếu family_id → không hiện')
})

test('canDeletePhoto: người tải / người tạo kỷ niệm / admin; thành viên khác ✗; ông bà ✗; ảnh cũ không có người tải', () => {
  const ph = { uploaded_by: { id: 'up' } }
  assert.equal(mp.canDeletePhoto(u('up', 'grandchild'), fam('member'), mem, ph), true)
  assert.equal(mp.canDeletePhoto(u('owner', 'grandchild'), fam('member'), mem, ph), true)
  assert.equal(mp.canDeletePhoto(u('x', 'grandchild'), fam('admin'), mem, ph), true)
  assert.equal(mp.canDeletePhoto(u('x', 'grandchild'), fam('member'), mem, ph), false)
  assert.equal(mp.canDeletePhoto(u('up', 'elder'), fam('elder'), mem, ph), false, 'giao diện ông bà không có nút xoá ảnh')
  assert.equal(mp.canDeletePhoto(u('x', 'grandchild'), fam('member'), mem, { uploaded_by: null }), false)
  assert.equal(mp.canDeletePhoto(u('owner', 'grandchild'), fam('member'), mem, { uploaded_by: null }), true)
  assert.equal(mp.canDeletePhoto(u('x', 'grandchild'), fam('admin'), { ...mem, family_id: 'khac' }, ph), false)
})

test('canDeleteComment: người viết hoặc admin gia đình', () => {
  const c = { user: { id: 'w' } }
  assert.equal(mp.canDeleteComment(u('w', 'grandchild'), fam('member'), c), true)
  assert.equal(mp.canDeleteComment(u('x', 'grandchild'), fam('admin'), c), true)
  assert.equal(mp.canDeleteComment(u('x', 'grandchild'), fam('member'), c), false)
  assert.equal(mp.canDeleteComment(null, fam('admin'), c), false)
})
