import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB } = requireBindings(event)
  const id = getRouterParam(event, 'id') || ''
  const body = await readBody<{ category_id?: string; name?: string; slug?: string; description?: string; count_download?: number }>(event)
  const fields: string[] = []
  const values: unknown[] = []
  if (body.category_id !== undefined) { fields.push('category_id = ?'); values.push(body.category_id) }
  if (body.name !== undefined) { fields.push('name = ?'); values.push(String(body.name).trim()) }
  if (body.slug !== undefined) { fields.push('slug = ?'); values.push(String(body.slug).trim().toLowerCase()) }
  if (body.description !== undefined) { fields.push('description = ?'); values.push(String(body.description)) }
  if (body.count_download !== undefined) { fields.push('count_download = ?'); values.push(Number(body.count_download)) }
  if (!fields.length) return { status: true }
  values.push(id)
  await DB.prepare(`UPDATE packs SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ?`).bind(...values).run()
  return { status: true }
})
