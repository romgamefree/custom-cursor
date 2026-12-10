// How the website's pages reach the Custom Cursor extension. The extension
// announces its ID on the page; the published ID is the fallback.
const EXTENSION_ID = 'jdmjkpkkhbepkcpeepojhpfbgncopflb'
export const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname)
const localExtensionId = isLocal ? new URLSearchParams(location.search).get('extensionId') : null
const defaultExtensionId = isLocal ? 'eeckgimlnpbnoekeafcgndpoobchhlai' : EXTENSION_ID
const extensionIdAttribute = 'data-custom-cursor-extension-id'

export function sendExtensionMessage(message) {
  return new Promise((resolve, reject) => {
    const runtime = globalThis.chrome?.runtime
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
