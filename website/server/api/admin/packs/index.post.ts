import { assetExtension, requireAdmin, requireBindings } from '../../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { DB, CURSOR_ASSETS } = requireBindings(event)
  const form = await readMultipartFormData(event)
  const value = (name: string) => form?.find(part => part.name === name)?.data?.toString() || ''
  const file = (name: string) => form?.find(part => part.name === name && part.filename)
  const categoryId = value('category_id')
  const name = value('name').trim()
  const slug = value('slug').trim().toLowerCase()
  if (!categoryId || !name || !/^[a-z0-9-]+$/.test(slug)) throw createError({ statusCode: 400, statusMessage: 'category_id, name and valid slug are required' })
  const id = value('id') || crypto.randomUUID()
  await DB.prepare(`INSERT INTO packs (id, category_id, name, slug, description, count_download) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`).bind(id, categoryId, name, slug, value('description'), Number(value('count_download') || 0)).run()

  for (const type of ['pack', 'cursor', 'pointer'] as const) {
    const upload = file(type)
    if (!upload) continue
    const contentType = upload.type || 'image/png'
    const key = `packs/${id}/${type}.${assetExtension(upload.filename || '', contentType)}`
    await CURSOR_ASSETS.put(key, upload.data, { httpMetadata: { contentType } })
    await DB.prepare(`INSERT INTO assets (pack_id, type, object_key, content_type, width, height, offset_x, offset_y) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`).bind(id, type, key, contentType, Number(value(`${type}_width`) || 32), Number(value(`${type}_height`) || 32), Number(value(`${type}_offset_x`) || 0), Number(value(`${type}_offset_y`) || 0)).run()
  }
  return { id, slug, name }
})
