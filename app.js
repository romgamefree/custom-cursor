const EXTENSION_ID = 'jdmjkpkkhbepkcpeepojhpfbgncopflb'
const params = new URLSearchParams(location.search)
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname)
const localExtensionId = isLocal ? params.get('extensionId') : null
const defaultExtensionId = isLocal ? 'eeckgimlnpbnoekeafcgndpoobchhlai' : EXTENSION_ID
const extensionIdAttribute = 'data-custom-cursor-extension-id'
const state = { items: [], config: null, query: params.get('q') || '', category: 'all', readyOnly: false, pending: null }
const rows = document.querySelector('#cursorRows')
const searchInput = document.querySelector('#searchInput')
const categorySelect = document.querySelector('#categorySelect')
const readyOnly = document.querySelector('#readyOnly')
const resultCount = document.querySelector('#resultCount')
const extensionState = document.querySelector('#extensionState')
const toast = document.querySelector('#toast')

const chromeRuntime = () => globalThis.chrome?.runtime

function notify(message) {
  toast.textContent = message
  toast.classList.add('show')
  clearTimeout(notify.timer)
  notify.timer = setTimeout(() => toast.classList.remove('show'), 3200)
}

function sendExtensionMessage(message) {
  return new Promise((resolve, reject) => {
    const runtime = chromeRuntime()
    const extensionId = localExtensionId || document.documentElement.getAttribute(extensionIdAttribute) || defaultExtensionId
    if (!/^[a-p]{32}$/.test(extensionId)) return reject(new Error('Invalid Chrome extension ID. Copy it from chrome://extensions.'))
    if (!runtime?.sendMessage) return reject(new Error('Open this page in Brave or Chrome with the extension installed.'))
    runtime.sendMessage(extensionId, message, (response) => {
      if (runtime.lastError) return reject(new Error(runtime.lastError.message || 'Extension did not respond.'))
      if (response?.error) return reject(new Error(response.error))
      resolve(response || {})
    })
  })
}

function isInstalled(item) {
  const categories = state.config?.collection || {}
  const category = categories[item.category.slug]
  return Boolean(category?.items?.some(pack => String(pack.id) === String(item.id)))
}

function hasAssets(item) {
  return Boolean(item.cursor?.path && item.pointer?.path)
}

function visibleItems() {
  const query = state.query.toLowerCase()
  return state.items.filter(item => {
    const matchesText = !query || `${item.name} ${item.category.name} ${item.slug} ${item.id}`.toLowerCase().includes(query)
    const matchesCategory = state.category === 'all' || item.category.slug === state.category
    const matchesReady = !state.readyOnly || hasAssets(item)
    return matchesText && matchesCategory && matchesReady
  })
}

function assetCell(asset, label) {
  if (!asset?.path) return `<span class="asset-preview missing">${label} missing</span>`
  return `<span class="asset-preview"><img src="${asset.path}" alt="">${label}</span>`
}

function render() {
  const items = visibleItems()
  resultCount.textContent = `${items.length} of ${state.items.length}`
  if (!items.length) {
    rows.innerHTML = '<tr><td colspan="6" class="empty">No cursor matches these filters.</td></tr>'
    return
  }
  rows.innerHTML = items.map(item => {
    const installed = isInstalled(item)
    const ready = hasAssets(item)
    const pending = state.pending === item
    const requiresUpdate = installed && !state.config?.supportsPackManagement
    const button = requiresUpdate ? 'Reload extension' : installed ? (pending ? 'Removing…' : 'Remove') : pending ? 'Adding…' : ready ? 'Add' : 'Missing data'
    const status = installed ? '<span class="status added">In extension</span>' : ready ? '<span class="status ready">Ready</span>' : '<span class="status">Needs cursor + pointer</span>'
    return `<tr>
      <td><div class="pack-cell"><img class="pack-image" src="${item.pack.image || ''}" alt="" loading="lazy"><span class="pack-name"><strong>${item.name}</strong><small>${item.slug || item.id}</small></span></div></td>
      <td class="category-cell"><strong>${item.category.name}</strong><br><small>${item.category.slug}</small></td>
      <td>${assetCell(item.cursor, 'Cursor')}</td>
      <td>${assetCell(item.pointer, 'Pointer')}</td>
      <td>${status}</td>
      <td><button class="add-button ${installed ? 'remove-button' : ''}" data-pack-id="${item.id}" data-category="${item.category.slug}" ${!state.config || state.pending || requiresUpdate || (!installed && !ready) ? 'disabled' : ''}>${button}</button></td>
    </tr>`
  }).join('')
}

async function toDataUrl(path) {
  if (path.startsWith('data:')) return path
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Unable to load ${path}`)
  const blob = await response.blob()
  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

async function prepareAsset(asset) {
  const [path, pressed, frames] = await Promise.all([
    toDataUrl(asset.path),
    asset.pressed && toDataUrl(asset.pressed),
    asset.frames && Promise.all(asset.frames.map(toDataUrl))
  ])
  return {
    ...asset,
    path,
    image: path,
    originalPath: path,
    ...(pressed && { pressed }),
    ...(frames && { frames }),
    offsetSizeX: asset.offsetSizeX ?? asset.offsetX ?? 0,
    offsetSizeY: asset.offsetSizeY ?? asset.offsetY ?? 0
  }
}

async function preparePack(item) {
  const [image, cursor, pointer] = await Promise.all([
    toDataUrl(item.pack.image),
    prepareAsset(item.cursor),
    prepareAsset(item.pointer)
  ])
  return { ...item.pack, bundled: false, image, cursor, pointer }
}

async function toggleItem(item) {
  if (state.pending || !state.config) return
  const removing = isInstalled(item)
  state.pending = item
  render()
  try {
    const slug = item.category.slug
    if (state.config.supportsPackManagement) {
      const message = removing
        ? { action: 'remove_pack', slug, id: item.id }
        : { action: 'install_pack', slug, category: item.category, pack: await preparePack(item) }
      const { collection } = await sendExtensionMessage(message)
      if (!collection) throw new Error('Reload the extension to manage cursor packs.')
      state.config = { ...state.config, collection }
    } else {
      if (removing) throw new Error('Reload version 1.0.1 of the extension to remove cursor packs.')
      const pack = await preparePack(item)
      const existing = state.config.collection?.[slug]
      const collection = { ...item.category, image: pack.image, ...existing, items: [...(existing?.items || []), pack] }
      await sendExtensionMessage({ action: 'install_collection', slug, name: slug, collection })
      state.config = await sendExtensionMessage({ action: 'get_config' })
    }
    notify(`${item.name} ${removing ? 'removed from extension' : 'added to extension'}`)
  } catch (error) {
    notify(error instanceof Error ? error.message : 'Unable to update cursor')
  } finally {
    state.pending = null
    render()
  }
}

async function loadExtension() {
  try {
    state.config = await sendExtensionMessage({ action: 'get_config' })
    extensionState.textContent = 'Extension connected'
    extensionState.dataset.state = 'ready'
    if (!state.config.supportsPackManagement) {
      document.querySelector('#pageNote').textContent = 'To remove cursor packs, reload extension version 1.0.1 from stuff/new-extension.'
    }
  } catch (error) {
    extensionState.textContent = 'Extension not connected'
    extensionState.dataset.state = 'error'
    const reason = error instanceof Error ? error.message : 'Install and reload the extension to use Add.'
    const help = isLocal ? ' Copy the unpacked extension ID from chrome://extensions and open this URL with ?extensionId=YOUR_ID.' : ''
    document.querySelector('#pageNote').textContent = reason + help
  }
}

async function boot() {
  try {
    const response = await fetch('./libs/collections.json')
    if (!response.ok) throw new Error('Unable to load the cursor catalog')
    const data = await response.json()
    state.items = Object.values(data).flatMap(({ id, name, slug, items }) =>
      items.map(pack => ({
        id: pack.id,
        name: pack.name,
        slug: pack.image.split('/').at(-2),
        category: { id, name, slug },
        pack,
        cursor: pack.cursor,
        pointer: pack.pointer
      }))
    )
    const categories = [...new Map(state.items.map(item => [item.category.slug, item.category])).values()].sort((a, b) => a.name.localeCompare(b.name))
    categorySelect.insertAdjacentHTML('beforeend', categories.map(category => `<option value="${category.slug}">${category.name}</option>`).join(''))
    render()
    await loadExtension()
    render()
  } catch (error) {
    rows.innerHTML = `<tr><td colspan="6" class="empty">${error instanceof Error ? error.message : 'Unable to load cursor data'}</td></tr>`
  }
}

searchInput.value = state.query
searchInput.addEventListener('input', event => { state.query = event.target.value; render() })
categorySelect.addEventListener('change', event => { state.category = event.target.value; render() })
readyOnly.addEventListener('change', event => { state.readyOnly = event.target.checked; render() })
rows.addEventListener('click', event => {
  const button = event.target.closest('[data-pack-id]')
  if (!button) return
  const item = state.items.find(item => String(item.id) === button.dataset.packId && item.category.slug === button.dataset.category)
  if (item) toggleItem(item)
})
boot()
