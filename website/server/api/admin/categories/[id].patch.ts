import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB } = requireBindings(event)
  const id = getRouterParam(event, 'id') || ''
  const body = await readBody<{ name?: string; slug?: string; sort_order?: number }>(event)
  const fields: string[] = []
  const values: unknown[] = []
  if (body.name !== undefined) { fields.push('name = ?'); values.push(String(body.name).trim()) }
  if (body.slug !== undefined) { fields.push('slug = ?'); values.push(String(body.slug).trim().toLowerCase()) }
  if (body.sort_order !== undefined) { fields.push('sort_order = ?'); values.push(Number(body.sort_order)) }
  if (!fields.length) return { status: true }
  values.push(id)
  await DB.prepare(`UPDATE categories SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ?`).bind(...values).run()
  return { status: true }
})
