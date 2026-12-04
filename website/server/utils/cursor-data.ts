import type { D1DatabaseLike, R2BucketLike } from './cloudflare'
import { toDataUrl } from './cloudflare'

interface CategoryRow {
  id: string
  name: string
  slug: string
  image_key: string | null
  sort_order: number
  count_download: number
}

interface PackRow {
  id: string
  category_id: string
  name: string
  slug: string
  description: string | null
  image_key: string | null
  count_download: number
}

interface AssetRow {
  pack_id: string
  type: 'pack' | 'cursor' | 'pointer'
  object_key: string
  content_type: string
  width: number
  height: number
  offset_x: number
  offset_y: number
}

async function readAsset(bucket: R2BucketLike, key: string | null, contentType: string): Promise<string> {
  if (!key) return ''
  const object = await bucket.get(key)
  return object ? toDataUrl(await object.arrayBuffer(), contentType) : ''
}

export async function getCollection(db: D1DatabaseLike, bucket: R2BucketLike, slug: string) {
  const category = await db.prepare(`SELECT id, name, slug, image_key, sort_order, count_download FROM categories WHERE slug = ?1`).bind(slug).first<CategoryRow>()
  if (!category) return null

  const packs = await db.prepare(`SELECT id, category_id, name, slug, description, image_key, count_download FROM packs WHERE category_id = ?1 ORDER BY created_at DESC`).bind(category.id).all<PackRow>()
  const items = []

  for (const pack of packs.results) {
    const assets = await db.prepare(`SELECT pack_id, type, object_key, content_type, width, height, offset_x, offset_y FROM assets WHERE pack_id = ?1`).bind(pack.id).all<AssetRow>()
    const byType = Object.fromEntries(assets.results.map(asset => [asset.type, asset])) as Partial<Record<AssetRow['type'], AssetRow>>
    const cursor = byType.cursor
    const pointer = byType.pointer
    if (!cursor || !pointer) continue

    items.push({
      id: pack.id,
      name: pack.name,
      slug: pack.slug,
      description: pack.description || '',
      image: await readAsset(bucket, byType.pack?.object_key || pack.image_key, byType.pack?.content_type || 'image/png'),
      count_download: pack.count_download,
      cursor: {
        id: `${pack.id}-cursor`,
        name: pack.name,
        path: await readAsset(bucket, cursor.object_key, cursor.content_type),
        width: cursor.width,
        height: cursor.height,
        offsetX: cursor.offset_x,
        offsetY: cursor.offset_y
      },
      pointer: {
        id: `${pack.id}-pointer`,
        name: pack.name,
        path: await readAsset(bucket, pointer.object_key, pointer.content_type),
        width: pointer.width,
        height: pointer.height,
        offsetX: pointer.offset_x,
        offsetY: pointer.offset_y
      }
    })
  }

  const firstPackImage = items[0]?.image || ''
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    image: await readAsset(bucket, category.image_key, 'image/png') || firstPackImage,
    sort_order: category.sort_order,
    count_download: category.count_download,
    items
  }
}
