<script setup lang="ts">
import cursorImage from '~/assets/cursors/cursor.png'
import pointerImage from '~/assets/cursors/pointer.png'
import packImage from '~/assets/cursors/pack.png'

interface CursorSettings {
  enabled: boolean
  cursorId: string
  cursorDataUrl: string
  pointerDataUrl: string
  hotspotX: number
  hotspotY: number
  size: number
}

interface ExtensionResponse {
  status?: boolean
  error?: string
  data?: unknown
}

interface CollectionResponse {
  id: string
  name: string
  slug: string
  image: string
  items: Array<Record<string, unknown>>
}

interface ChromeRuntimeApi {
  lastError?: { message?: string }
  sendMessage: (
    extensionId: string,
    message: Record<string, unknown>,
    callback: (response?: ExtensionResponse) => void
  ) => void
}

interface ChromePageApi {
  runtime?: ChromeRuntimeApi
}

const extensionId = 'ogdlpmhglpejoiomcodnpjnfgcpmgale'

const item = {
  id: 'san-x-yonayona-poropo',
  title: 'San-X Yonayona Poropo Flying Squirrel Cursor',
  collection: 'San-X',
  cursor: cursorImage,
  pointer: pointerImage,
  added: 2261
}

const added = ref(false)
const detailOpen = ref(false)
const copied = ref(false)

async function toDataUrl(url: string): Promise<string> {
  const response = await fetch(url)
  const blob = await response.blob()
  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

async function getSettings(): Promise<CursorSettings> {
  return {
    enabled: true,
    cursorId: item.id,
    cursorDataUrl: await toDataUrl(item.cursor),
    pointerDataUrl: await toDataUrl(item.pointer),
    hotspotX: 2,
    hotspotY: 2,
    size: 32
  }
}

function getChromeRuntime(): ChromeRuntimeApi {
  const chromeApi = (globalThis as typeof globalThis & { chrome?: ChromePageApi }).chrome
  if (!chromeApi?.runtime) {
    throw new Error('Chrome extension API is unavailable. Open this page in Chrome.')
  }

  return chromeApi.runtime
}

function sendExtensionMessage(message: Record<string, unknown>): Promise<ExtensionResponse> {
  return new Promise((resolve, reject) => {
    try {
      const runtime = getChromeRuntime()
      runtime.sendMessage(extensionId, message, (response) => {
        if (runtime.lastError) {
          reject(new Error(runtime.lastError.message || 'Extension is not responding'))
          return
        }

        if (response?.error) {
          reject(new Error(response.error))
          return
        }

        resolve(response || {})
      })
    } catch (error) {
      reject(error)
    }
  })
}

async function addCursor(): Promise<void> {
  const settings = await getSettings()
  const pack = {
    id: item.id,
    name: item.title,
    image: settings.cursorDataUrl,
    cursor: {
      id: `${item.id}-cursor`,
      name: item.title,
      path: settings.cursorDataUrl,
      image: settings.cursorDataUrl,
      originalPath: settings.cursorDataUrl,
      width: 32,
      height: 32,
      offsetX: settings.hotspotX,
      offsetY: settings.hotspotY
    },
    pointer: {
      id: `${item.id}-pointer`,
      name: item.title,
      path: settings.pointerDataUrl,
      image: settings.pointerDataUrl,
      originalPath: settings.pointerDataUrl,
      width: 32,
      height: 32,
      offsetX: settings.hotspotX,
      offsetY: settings.hotspotY
    }
  }
  const fallbackCollection = {
    id: item.id,
    name: item.collection,
    slug: item.id,
    image: settings.cursorDataUrl,
    items: [pack]
  }
  let collection: CollectionResponse | typeof fallbackCollection = fallbackCollection

  try {
    collection = await $fetch<CollectionResponse>('/api/collections/san-x')
  } catch {
    // Keep the local preview usable before the D1/R2 collection is seeded.
  }

  await sendExtensionMessage({ action: 'get_config' })
  await sendExtensionMessage({
    action: 'install_collection',
    name: collection.slug,
    slug: collection.slug,
    collection
  })

  localStorage.setItem('custom-cursor-settings', JSON.stringify(settings))
  added.value = true
}

async function copyCss(): Promise<void> {
  const settings = await getSettings()
  await navigator.clipboard.writeText(`* { cursor: url("${settings.cursorDataUrl}") 2 2, auto !important; } a, button, [role=button] { cursor: url("${settings.pointerDataUrl}") 2 2, pointer !important; }`)
  copied.value = true
  window.setTimeout(() => copied.value = false, 1800)
}

onMounted(() => {
  added.value = Boolean(localStorage.getItem('custom-cursor-settings'))
})
</script>

<template>
  <main class="collection-page">
    <header class="collection-header">
      <div class="collection-brand"><span class="brand-star">✦</span><span>CURSOR COLLECTION</span></div>
      <div class="collection-meta">SAN-X <span>·</span> 01 CURSOR</div>
    </header>

    <section class="collection-grid" aria-label="Cursor collection">
      <article class="cursor-product" :class="{ added }">
        <div v-if="added" class="added-ribbon"><UIcon name="i-lucide-star" /></div>
        <h1>{{ item.title }}</h1>
        <div class="product-art" aria-label="San-X cursor and pointer preview">
          <div class="art-piece"><img :src="item.cursor" alt="San-X Yonayona Poropo cursor" /><span>CURSOR</span></div>
          <div class="art-piece"><img :src="item.pointer" alt="San-X Yonayona Poropo pointer" /><span>POINTER</span></div>
        </div>
        <div class="product-actions">
          <button class="button button-add" type="button" @click="addCursor">{{ added ? 'ADDED' : 'ADD' }}</button>
          <button class="button button-view" type="button" @click="detailOpen = true">VIEW</button>
        </div>
        <div class="product-footer"><span>{{ item.collection }}</span><span>{{ item.added }} people added this cursor</span></div>
      </article>
    </section>

    <div v-if="detailOpen" class="detail-backdrop" role="presentation" @click.self="detailOpen = false">
      <section class="detail-modal" role="dialog" aria-modal="true" :aria-label="item.title">
        <button class="close-button" type="button" aria-label="Close" @click="detailOpen = false">×</button>
        <div class="detail-images"><img :src="packImage" alt="San-X Yonayona Poropo cursor and pointer pack" /></div>
        <div class="hover-demo" :style="{ cursor: `url(${item.cursor}) 2 2, default` }"><button class="hover-demo-button" type="button" :style="{ cursor: `url(${item.pointer}) 2 2, pointer` }">HOVER ME<img :src="item.pointer" alt="Pointer preview" /></button></div>
        <h2>{{ item.title }}</h2>
        <div class="detail-buttons"><button class="button button-add" type="button" @click="addCursor">{{ added ? 'ADDED' : 'ADD' }}</button><button class="button button-view" type="button" @click="copyCss">{{ copied ? 'COPIED CSS' : 'COPY CSS' }}</button></div>
      </section>
    </div>
  </main>
</template>
