import { readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

type Asset = {
  id: string
  name: string
  path: string
  width: number
  height: number
  offsetX: number
  offsetY: number
  offsetSizeX: number
  offsetSizeY: number
}

type CursorItem = {
  id: string
  name: string
  slug: string
  category: { id: string; name: string; slug: string }
  pack: { id: string; name: string; image: string; count_download: number }
  cursor: Asset
  pointer: Asset
  detailUrl: string
  description?: string
}

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const DEFAULT_HOME = 'https://custom-cursor.com/en/editors-picks/spider-verse-special'
const DEFAULT_DETAIL_DIR = resolve(ROOT, 'source-web-static')
const DEFAULT_OUTPUT = resolve(ROOT, 'web-static/data/cursors.json')

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(name)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback
}

function hasFlag(name: string): boolean {
  return process.argv.includes(name)
}

function decode(value: string): string {
  return value.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim()
}

function firstMatch(input: string, expression: RegExp): string {
  return input.match(expression)?.[1] ?? ''
}

function absoluteUrl(value: string, baseUrl: string): string {
  if (!value) return ''
  return new URL(value, baseUrl).toString()
}

function titleFromSlug(slug: string): string {
  return slug.split('-').filter(Boolean).map(word => word[0]?.toUpperCase() + word.slice(1)).join(' ')
}

function emptyAsset(name: string): Asset {
  return { id: '', name, path: '', width: 32, height: 32, offsetX: 0, offsetY: 0, offsetSizeX: 0, offsetSizeY: 0 }
}

function assetFromUrl(url: string, type: 'cursor' | 'pointer', name: string): Asset {
  const id = firstMatch(url, /\/db\/(\d+)(?:\/|$)/)
  return { id, name, path: url, width: 32, height: 32, offsetX: 0, offsetY: 0, offsetSizeX: 0, offsetSizeY: 0 }
}

function parseHome(html: string, baseUrl: string): CursorItem[] {
  const starts = [...html.matchAll(/<div\s+class=["']item["'][^>]*>/gi)].map(match => match.index ?? 0)
  return starts.map((start, index) => {
    const card = html.slice(start, starts[index + 1] ?? html.length)
    const detailUrl = firstMatch(card, /<a\s+class=["']item-img["'][^>]+href=["']([^"']+)/i)
    const slug = detailUrl.split('/').filter(Boolean).pop() ?? ''
    const categorySlug = detailUrl.split('/').filter(Boolean).at(-2) ?? 'uncategorized'
    const name = decode(firstMatch(card, /<h3\s+class=["']item-name["'][^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/i).replace(/<[^>]+>/g, ''))
    const packImage = absoluteUrl(decode(firstMatch(card, /<a\s+class=["']item-img["'][\s\S]*?<img[^>]+(?:src|srcset)=["']([^"']+)/i)), baseUrl)
    const collectionId = firstMatch(card, /data-collection-id=["']([^"']+)/i)
    const packId = firstMatch(card, /data-pack-id=["']([^"']+)/i)
    const categoryName = titleFromSlug(categorySlug)
    return {
      id: packId,
      name,
      slug,
      category: { id: collectionId, name: categoryName, slug: categorySlug },
      pack: { id: packId, name, image: packImage, count_download: 0 },
      cursor: emptyAsset(name),
      pointer: emptyAsset(name),
      detailUrl: absoluteUrl(detailUrl, baseUrl)
    }
  }).filter(item => item.id && item.slug)
}

function parseDetail(html: string, baseUrl: string): Partial<CursorItem> {
  const canonical = firstMatch(html, /<link\s+rel=["']canonical["'][^>]+href=["']([^"']+)/i)
  const detailUrl = absoluteUrl(canonical, baseUrl)
  const packBlock = html.slice(html.indexOf('window.cursorPack'))
  const source = packBlock.includes('</script>') ? packBlock.slice(0, packBlock.indexOf('</script>')) : packBlock
  const name = decode(firstMatch(source, /name:\s*`([^`]*)`/i) || firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i).replace(/<[^>]+>/g, '').replace(/\s+Cursor\s*$/i, ''))
  const slug = firstMatch(source, /slug:\s*`([^`]*)`/i) || detailUrl.split('/').filter(Boolean).pop() || ''
  const packId = firstMatch(source, /id:\s*`([^`]*)`/i)
  const description = decode(firstMatch(source, /short_description:\s*`([\s\S]*?)`/i))
  const images = [...source.matchAll(/https?:[^'"\s`]+(?:cursor|pointer)\.png/gi)].map(match => match[0])
  const cursorUrl = images.find(url => /cursor\.png/i.test(url)) ?? ''
  const pointerUrl = images.find(url => /pointer\.png/i.test(url)) ?? ''
  const categorySlug = detailUrl.split('/').filter(Boolean).at(-2) ?? ''
  const cursor = cursorUrl ? assetFromUrl(cursorUrl, 'cursor', name) : emptyAsset(name)
  const pointer = pointerUrl ? assetFromUrl(pointerUrl, 'pointer', name) : emptyAsset(name)
  const packImage = absoluteUrl(firstMatch(html, /<meta\s+property=["']og:image["'][^>]+content=["']([^"']+)/i), baseUrl)
  return { id: packId, name, slug, detailUrl, description, pack: { id: packId, name, image: packImage, count_download: 0 }, category: { id: '', name: titleFromSlug(categorySlug), slug: categorySlug }, cursor, pointer }
}

async function loadSource(pathOrUrl: string): Promise<string> {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    const response = await fetch(pathOrUrl, {
      headers: {
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'accept-language': 'en-US,en;q=0.9',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      }
    })
    if (!response.ok) {
      if (response.headers.get('cf-mitigated') === 'challenge') {
        throw new Error(`Cloudflare challenge blocked ${pathOrUrl}; run the scraper from an authenticated browser session or provide an exported HTML response.`)
      }
      throw new Error(`${response.status} ${response.statusText}: ${pathOrUrl}`)
    }
    return response.text()
  }
  return readFile(resolve(pathOrUrl), 'utf8')
}

async function detailIndex(directory: string): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  for (const file of await readdir(directory)) {
    if (extname(file).toLowerCase() !== '.html') continue
    const html = await readFile(resolve(directory, file), 'utf8')
    const detail = parseDetail(html, 'https://custom-cursor.com')
    if (detail.slug) result.set(detail.slug, html)
  }
  return result
}

async function main() {
  const homeInput = arg('--home', DEFAULT_HOME)
  const detailDir = arg('--detail-dir', DEFAULT_DETAIL_DIR)
  const output = resolve(arg('--output', DEFAULT_OUTPUT))
  const baseUrl = arg('--base-url', 'https://custom-cursor.com')
  const concurrency = Math.max(1, Number(arg('--concurrency', '4')) || 4)
  const limit = Number(arg('--limit', '0')) || 0
  let browser: any
  let load = loadSource
  if (hasFlag('--browser')) {
    const { chromium } = await import('playwright-core')
    const executablePath = arg('--chrome-path', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    browser = await chromium.launch({ executablePath, headless: false })
    const context = await browser.newContext()
    load = async (pathOrUrl: string) => {
      const page = await context.newPage()
      try {
        await page.goto(pathOrUrl, { waitUntil: 'domcontentloaded', timeout: 60000 })
        await page.waitForTimeout(1500)
        let html = await page.content()
        if (/Just a moment|challenge-platform|cf-chl-/i.test(html)) {
          console.log(`Cloudflare challenge detected for ${pathOrUrl}. Complete it in the opened Chrome window...`)
          try {
            await page.waitForFunction(() => !/Just a moment|challenge-platform|cf-chl-/i.test(document.documentElement.outerHTML), { timeout: 60000 })
            html = await page.content()
          } catch {
            throw new Error(`Cloudflare challenge was not completed for ${pathOrUrl} within 60 seconds.`)
          }
        }
        return html
      } finally {
        await page.close()
      }
    }
  }
  const homeHtml = await load(homeInput)
  const items = parseHome(homeHtml, baseUrl).slice(0, limit || undefined)
  const localDetails = hasFlag('--use-local-details') ? await detailIndex(detailDir) : new Map<string, string>()
  let next = 0
  async function worker() {
    while (next < items.length) {
      const item = items[next++]
      try {
        const detailHtml = localDetails.get(item.slug) ?? await load(item.detailUrl)
        const detail = parseDetail(detailHtml, baseUrl)
        item.name = detail.name || item.name
        item.pack = {
          ...item.pack,
          ...(detail.pack || {}),
          id: item.id,
          name: item.name,
          image: detail.pack?.image || item.pack.image
        }
        item.cursor = detail.cursor || item.cursor
        item.pointer = detail.pointer || item.pointer
        item.description = detail.description
        console.log(`[${next}/${items.length}] ${item.name}: ${item.cursor.path && item.pointer.path ? 'ready' : 'missing assets'}`)
      } catch (error) {
        console.warn(`[${next}/${items.length}] ${item.name}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker))
  const payload = { version: 1, generatedAt: new Date().toISOString(), source: homeInput, items }
  await writeFile(output, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  const ready = items.filter(item => item.cursor.path && item.pointer.path).length
  console.log(`Wrote ${items.length} items (${ready} ready) to ${output}`)
  await browser?.close()
}

main().catch(error => { console.error(error); process.exitCode = 1 })
