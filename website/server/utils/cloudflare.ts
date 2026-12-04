export interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success?: boolean
  meta?: Record<string, unknown>
}

export interface D1Statement {
  bind(...values: unknown[]): D1Statement
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  first<T = Record<string, unknown>>(): Promise<T | null>
  run(): Promise<unknown>
}

export interface D1DatabaseLike {
  prepare(query: string): D1Statement
  batch(statements: D1Statement[]): Promise<unknown>
}

export interface R2ObjectLike {
  body: ReadableStream<Uint8Array> | null
  httpMetadata?: { contentType?: string }
  arrayBuffer(): Promise<ArrayBuffer>
}

export interface R2BucketLike {
  put(key: string, value: ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array>, options?: Record<string, unknown>): Promise<unknown>
  get(key: string): Promise<R2ObjectLike | null>
  delete(key: string): Promise<void>
}

export interface CloudflareBindings {
  DB?: D1DatabaseLike
  CURSOR_ASSETS?: R2BucketLike
  NUXT_ADMIN_TOKEN?: string
}

export function getBindings(event: { context: Record<string, unknown> }): CloudflareBindings {
  const cloudflare = event.context.cloudflare as { env?: CloudflareBindings } | undefined
  return cloudflare?.env || {}
}

export function requireAdmin(event: { context: Record<string, unknown>; node?: { req?: { headers?: Record<string, string | string[] | undefined> } } }): void {
  const config = useRuntimeConfig(event)
  const expected = String(getBindings(event).NUXT_ADMIN_TOKEN || config.adminToken || '')
  const headers = event.node?.req?.headers || {}
  const provided = headers['x-admin-token']
  const token = Array.isArray(provided) ? provided[0] : provided

  if (!expected || token !== expected) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid admin token' })
  }
}

export function requireBindings(event: { context: Record<string, unknown> }): Required<CloudflareBindings> {
  const bindings = getBindings(event)
  if (!bindings.DB || !bindings.CURSOR_ASSETS) {
    throw createError({ statusCode: 503, statusMessage: 'Cloudflare D1/R2 bindings are not configured' })
  }
  return bindings as Required<CloudflareBindings>
}

export function toDataUrl(bytes: ArrayBuffer, contentType = 'image/png'): string {
  const binary = String.fromCharCode(...new Uint8Array(bytes))
  return `data:${contentType};base64,${btoa(binary)}`
}

export function assetExtension(fileName: string, contentType: string): string {
  const fromName = fileName.split('.').pop()?.toLowerCase()
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName
  if (contentType.includes('webp')) return 'webp'
  if (contentType.includes('jpeg')) return 'jpg'
  return 'png'
}
