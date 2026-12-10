// The trail and click effect libraries: trail.html and click-effect.html.
// Each lists one catalog and adds or removes its effects in the extension.
import { isLocal, sendExtensionMessage } from './extension.js'

// `key` is where the extension keeps the catalog; `type` is the field of an
// item that says how it is drawn.
const KINDS = {
  trail: {
    file: './libs/trails.json', key: 'trails', type: 'trail', noun: 'trail', plural: 'trails',
    styles: { fade: 'Soft fade', neon: 'Neon line', pixels: 'Pixels', stars: 'Stars', flame: 'Flame', dashes: 'Dashes', sprite: 'Picture' }
  },
  click: {
    file: './libs/click-effects.json', key: 'clickEffects', type: 'burst', noun: 'click effect', plural: 'click effects',
    styles: { ripple: 'Ripple', glow: 'Glow', pixels: 'Pixels', stars: 'Stars', hearts: 'Hearts', sparks: 'Sparks', slash: 'Slash' }
  }
}
const kindName = document.body.dataset.kind
const kind = KINDS[kindName]
const state = { items: [], config: null, query: new URLSearchParams(location.search).get('q') || '', category: 'all', pending: null }
const rows = document.querySelector('#effectRows')
const searchInput = document.querySelector('#searchInput')
const categorySelect = document.querySelector('#categorySelect')
const resultCount = document.querySelector('#resultCount')
const extensionState = document.querySelector('#extensionState')
const pageNote = document.querySelector('#pageNote')
const toast = document.querySelector('#toast')
const COLUMNS = 6

const escapeHtml = text => String(text).replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`)
const errorText = (error, fallback) => error instanceof Error ? error.message : fallback

function notify(message) {
  toast.textContent = message
  toast.classList.add('show')
  clearTimeout(notify.timer)
  notify.timer = setTimeout(() => toast.classList.remove('show'), 3200)
}

// An extension that knows the effect has it unless the user removed it.
const canManage = () => Boolean(state.config?.supportsEffectLibrary)
const isKnown = item => Object.values(state.config?.[kind.key] || {}).some(group => group.items?.some(effect => effect.id === item.id))
const isInstalled = item => canManage() && isKnown(item) && !(state.config.removedEffects || []).includes(`${kindName}/${item.id}`)

function visibleItems() {
  const query = state.query.toLowerCase()
  return state.items.filter(item =>
    (!query || `${item.name} ${item.category.name} ${item.id}`.toLowerCase().includes(query)) &&
    (state.category === 'all' || item.category.slug === state.category))
}

function preview(item) {
  if (item.svg) return `<span class="pack-image effect-preview"><img src="data:image/svg+xml,${encodeURIComponent(item.svg)}" alt=""></span>`
  const colors = item.colors?.length ? item.colors : ['#168ce5']
  const tint = `background-image: linear-gradient(135deg, ${colors[0]}, ${colors.at(-1)})`
  return `<span class="pack-image effect-preview" aria-hidden="true"><span class="effect-glyph" style="${tint}">${escapeHtml(item.symbol || '')}</span></span>`
}

function swatches(item) {
  if (!item.colors?.length) return '<span class="status">Default</span>'
  return `<span class="swatches">${item.colors.map(color => `<span title="${color}" style="background: ${color}"></span>`).join('')}</span>`
}

function render() {
  const items = visibleItems()
  resultCount.textContent = `${items.length} of ${state.items.length}`
  if (!items.length) {
    rows.innerHTML = `<tr><td colspan="${COLUMNS}" class="empty">No ${kind.noun} matches these filters.</td></tr>`
    return
  }
  rows.innerHTML = items.map(item => {
    const installed = isInstalled(item)
    const pending = state.pending === item
    const button = installed ? (pending ? 'Removing…' : 'Remove') : pending ? 'Adding…' : 'Add'
    const status = installed ? '<span class="status added">In extension</span>' : '<span class="status ready">Ready</span>'
    return `<tr>
      <td><div class="pack-cell">${preview(item)}<span class="pack-name"><strong>${escapeHtml(item.name)}</strong><small>${item.id}</small></span></div></td>
      <td class="category-cell"><strong>${escapeHtml(item.category.name)}</strong><br><small>${item.category.slug}</small></td>
      <td>${kind.styles[item[kind.type]]}</td>
      <td>${swatches(item)}</td>
      <td>${status}</td>
      <td><button class="add-button ${installed ? 'remove-button' : ''}" data-effect-id="${item.id}" ${!canManage() || state.pending ? 'disabled' : ''}>${button}</button></td>
    </tr>`
  }).join('')
}

async function toggleItem(item) {
  if (state.pending || !canManage()) return
  const removing = isInstalled(item)
  state.pending = item
  render()
  try {
    const { removedEffects } = await sendExtensionMessage({ action: removing ? 'remove_effect' : 'install_effect', kind: kindName, id: item.id })
    state.config = { ...state.config, removedEffects }
    notify(`${item.name} ${removing ? 'removed from extension' : 'added to extension'}`)
  } catch (error) {
    notify(errorText(error, `Unable to update the ${kind.noun}`))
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
    if (!canManage()) pageNote.textContent = `This version of the extension has no ${kind.plural} to manage. Update the extension, then reload this page.`
  } catch (error) {
    extensionState.textContent = 'Extension not connected'
    extensionState.dataset.state = 'error'
    const help = isLocal ? ' Copy the unpacked extension ID from chrome://extensions and open this URL with ?extensionId=YOUR_ID.' : ''
    pageNote.textContent = errorText(error, 'Install and reload the extension to use Add.') + help
  }
}

async function boot() {
  try {
    const response = await fetch(kind.file)
    if (!response.ok) throw new Error(`Unable to load the ${kind.noun} catalog`)
    const groups = Object.values(await response.json()).sort((a, b) => a.order - b.order)
    // Only what the pages can describe is listed, so an unknown kind never renders as "undefined".
    state.items = groups.flatMap(({ name, slug, items }) =>
      items.filter(item => Object.hasOwn(kind.styles, item[kind.type])).map(item => ({ ...item, category: { name, slug } })))
    categorySelect.insertAdjacentHTML('beforeend', groups.map(group => `<option value="${group.slug}">${escapeHtml(group.name)}</option>`).join(''))
    render()
    await loadExtension()
    render()
  } catch (error) {
    rows.innerHTML = `<tr><td colspan="${COLUMNS}" class="empty">${escapeHtml(errorText(error, 'Unable to load the catalog'))}</td></tr>`
  }
}

searchInput.value = state.query
searchInput.addEventListener('input', event => { state.query = event.target.value; render() })
categorySelect.addEventListener('change', event => { state.category = event.target.value; render() })
rows.addEventListener('click', event => {
  const button = event.target.closest('[data-effect-id]')
  const item = button && state.items.find(item => item.id === button.dataset.effectId)
  if (item) toggleItem(item)
})
boot()
