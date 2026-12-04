import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB } = requireBindings(event)
  await DB.prepare(`DELETE FROM categories WHERE id = ?1`).bind(getRouterParam(event, 'id') || '').run()
  return { status: true }
})
