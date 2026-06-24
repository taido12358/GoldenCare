import { Router, Request, Response } from 'express'
import path from 'path'
import fs from 'fs'

const router = Router()

// PUT /v1/upload/:filename — nhận raw body (kiểu presigned PUT)
router.put('/:filename', (req: Request, res: Response): void => {
  const safe = path.basename(req.params.filename)   // tránh path traversal
  const uploadsDir = path.resolve(process.env.UPLOADS_DIR || './uploads')
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })

  const dest   = path.join(uploadsDir, safe)
  const stream = fs.createWriteStream(dest)

  req.pipe(stream)
  stream.on('finish', () => res.status(200).send('OK'))
  stream.on('error', (err) => {
    console.error('[UPLOAD ERROR]', err)
    res.status(500).json({ success: false, error: 'Lưu file thất bại' })
  })
})

export default router
