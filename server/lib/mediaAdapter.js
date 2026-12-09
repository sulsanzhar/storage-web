import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { config } from '../config.js'
import { pool } from '../db/pool.js'
import { ApiError } from './errors.js'

/**
 * Compatible media storage adapter (aligned with Amirzhan's /api/media contract).
 * Handles avatars (public, JPG/PNG <= 5 MB) and private chat attachments (<= 20 MB, participant-only).
 */
export async function ensureUploadDir() {
  await fs.mkdir(config.uploadDir, { recursive: true })
}

export async function saveMediaFile({ ownerUserId, scope, visibility, chatId = null, file }) {
  if (!file) throw new ApiError(400, 'FILE_REQUIRED', 'Файл не передан')

  if (scope === 'avatar') {
    if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
      throw new ApiError(400, 'INVALID_AVATAR_TYPE', 'Аватар должен быть в формате JPG или PNG')
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'Размер аватара не должен превышать 5 МБ')
    }
  } else if (scope === 'chat_attachment') {
    if (file.size > 20 * 1024 * 1024) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'Размер вложения не должен превышать 20 МБ')
    }
  }

  await ensureUploadDir()
  const ext = path.extname(file.originalname || '').slice(0, 12) || ''
  const storedName = `${Date.now()}-${crypto.randomUUID()}${ext}`
  const fullPath = path.join(config.uploadDir, storedName)
  await fs.writeFile(fullPath, file.buffer)

  const res = await pool.query(
    `
    INSERT INTO media_files (owner_user_id, scope, visibility, chat_id, original_name, mime_type, size_bytes, storage_path)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id, owner_user_id, scope, visibility, chat_id, original_name, mime_type, size_bytes, created_at
    `,
    [ownerUserId, scope, visibility, chatId, file.originalname || storedName, file.mimetype, file.size, storedName],
  )

  const row = res.rows[0]
  return {
    mediaId: row.id,
    url: `/api/media/${row.id}`,
    name: row.original_name,
    mimeType: row.mime_type,
    size: Number(row.size_bytes),
    visibility: row.visibility,
    scope: row.scope,
  }
}

export async function getAuthorizedMedia(mediaId, viewerUser) {
  const res = await pool.query('SELECT * FROM media_files WHERE id = $1', [mediaId])
  const media = res.rows[0]
  if (!media) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Файл не найден')

  if (media.visibility === 'public') {
    return { media, fullPath: path.join(config.uploadDir, media.storage_path) }
  }

  if (!viewerUser) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Требуется авторизация для доступа к файлу')
  }

  if (media.owner_user_id === viewerUser.id || viewerUser.role === 'moderator' || viewerUser.role === 'admin') {
    return { media, fullPath: path.join(config.uploadDir, media.storage_path) }
  }

  if (media.chat_id) {
    const part = await pool.query(
      'SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2',
      [media.chat_id, viewerUser.id],
    )
    if (part.rowCount > 0) {
      return { media, fullPath: path.join(config.uploadDir, media.storage_path) }
    }
  }

  throw new ApiError(403, 'FORBIDDEN', 'Нет доступа к этому файлу')
}
