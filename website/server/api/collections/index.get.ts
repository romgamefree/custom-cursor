import { requireBindings } from '../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  const { DB } = requireBindings(event)
  const result = await DB.prepare(`SELECT id, name, slug, image_key, sort_order, count_download FROM categories ORDER BY sort_order ASC, name ASC`).all()
  return result.results
})
