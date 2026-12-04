import { requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB, CURSOR_ASSETS } = requireBindings(event)
  const id = getRouterParam(event, 'id') || ''
  const assets = await DB.prepare(`SELECT object_key FROM assets WHERE pack_id = ?1`).bind(id).all<{ object_key: string }>()
  await Promise.all(assets.results.map(asset => CURSOR_ASSETS.delete(asset.object_key)))
  await DB.prepare(`DELETE FROM packs WHERE id = ?1`).bind(id).run()
  return { status: true }
})
