import { getCollection } from '../../utils/cursor-data'
import { requireBindings } from '../../utils/cloudflare'

export default defineEventHandler(async (event) => {
  const { DB, CURSOR_ASSETS } = requireBindings(event)
  const collection = await getCollection(DB, CURSOR_ASSETS, getRouterParam(event, 'slug') || '')
  if (!collection) throw createError({ statusCode: 404, statusMessage: 'Collection not found' })
  return collection
})
