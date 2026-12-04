import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB } = requireBindings(event)
  const body = await readBody<{ id?: string; name?: string; slug?: string; sort_order?: number }>(event)
  const id = body.id || crypto.randomUUID()
  const name = String(body.name || '').trim()
  const slug = String(body.slug || '').trim().toLowerCase()
  if (!name || !/^[a-z0-9-]+$/.test(slug)) throw createError({ statusCode: 400, statusMessage: 'name and a valid slug are required' })
  await DB.prepare(`INSERT INTO categories (id, name, slug, sort_order) VALUES (?1, ?2, ?3, ?4)`).bind(id, name, slug, Number(body.sort_order || 0)).run()
  return { id, name, slug }
})
