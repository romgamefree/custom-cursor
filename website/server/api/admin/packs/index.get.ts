import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB } = requireBindings(event)
  return (await DB.prepare(`SELECT p.id, p.category_id, c.name AS category_name, p.name, p.slug, p.description, p.count_download, p.created_at, p.updated_at FROM packs p JOIN categories c ON c.id = p.category_id ORDER BY p.created_at DESC`).all()).results
})
