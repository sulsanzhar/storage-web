import fs from 'node:fs'
import { Router } from 'express'
import multer from 'multer'
import { pool } from '../db/pool.js'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { getAuthorizedMedia, saveMediaFile } from '../lib/mediaAdapter.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
})

// POST /api/media (upload avatar or private chat attachment; aligned with Amirzhan's media contract)
router.post(
  '/',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const scope = req.body?.scope || 'chat_attachment'
    const chatId = req.body?.chatId || null

    if (!['avatar', 'chat_attachment', 'listing', 'review'].includes(scope)) {
      throw new ApiError(400, 'INVALID_SCOPE', 'Недопустимый тип файла (scope)')
    }

    if (scope === 'chat_attachment' && chatId) {
      const part = await pool.query(
        'SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2',
        [chatId, req.user.id],
      )
      if (part.rowCount === 0) {
        throw new ApiError(403, 'FORBIDDEN', 'Вы не являетесь участником этого чата')
      }
    }

    const visibility = scope === 'avatar' || scope === 'listing' ? 'public' : 'private'
    const media = await saveMediaFile({
      ownerUserId: req.user.id,
      scope,
      visibility,
      chatId,
      file: req.file,
    })
    res.status(201).json({ media })
  }),
)

// GET /api/media/:id (enforces private access control for chat attachments)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { media, fullPath } = await getAuthorizedMedia(req.params.id, req.user)
    if (!fs.existsSync(fullPath)) {
      throw new ApiError(404, 'FILE_MISSING', 'Файл отсутствует на диске')
    }

    res.setHeader('Content-Type', media.mime_type || 'application/octet-stream')
    res.setHeader('Cache-Control', media.visibility === 'public' ? 'public, max-age=86400' : 'private, no-store')
    if (!media.mime_type?.startsWith('image/')) {
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(media.original_name)}"`)
    }
    fs.createReadStream(fullPath).pipe(res)
  }),
)

export default router
