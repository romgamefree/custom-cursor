import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB } = requireBindings(event)
  return (await DB.prepare(`SELECT id, name, slug, image_key, sort_order, count_download, created_at, updated_at FROM categories ORDER BY sort_order ASC, name ASC`).all()).results
})
