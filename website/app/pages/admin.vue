<script setup lang="ts">
interface Category {
  id: string
  name: string
  slug: string
  sort_order: number
}

interface Pack {
  id: string
  category_id: string
  category_name: string
  name: string
  slug: string
  description: string
}

const token = ref('')
const categories = ref<Category[]>([])
const packs = ref<Pack[]>([])
const message = ref('')
const error = ref('')
const categoryForm = reactive({ name: '', slug: '', sort_order: 0 })
const packForm = reactive({ category_id: '', name: '', slug: '', description: '' })
const files = reactive<{ pack?: File; cursor?: File; pointer?: File }>({})

const headers = computed(() => ({ 'x-admin-token': token.value }))

async function load(): Promise<void> {
  error.value = ''
  try {
    const [categoryData, packData] = await Promise.all([
      $fetch<Category[]>('/api/admin/categories', { headers: headers.value }),
      $fetch<Pack[]>('/api/admin/packs', { headers: headers.value })
    ])
    categories.value = categoryData
    packs.value = packData
    if (!packForm.category_id && categoryData[0]) packForm.category_id = categoryData[0].id
    localStorage.setItem('cursor-admin-token', token.value)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Unable to load admin data'
  }
}

async function createCategory(): Promise<void> {
  await $fetch('/api/admin/categories', { method: 'POST', headers: headers.value, body: categoryForm })
  categoryForm.name = ''
  categoryForm.slug = ''
  message.value = 'Category created'
  await load()
}

async function createPack(): Promise<void> {
  const form = new FormData()
  Object.entries(packForm).forEach(([key, value]) => form.append(key, value))
  if (files.pack) form.append('pack', files.pack)
  if (files.cursor) form.append('cursor', files.cursor)
  if (files.pointer) form.append('pointer', files.pointer)
  await $fetch('/api/admin/packs', { method: 'POST', headers: headers.value, body: form })
  packForm.name = ''
  packForm.slug = ''
  packForm.description = ''
  files.pack = undefined
  files.cursor = undefined
  files.pointer = undefined
  message.value = 'Pack created'
  await load()
}

async function removeCategory(id: string): Promise<void> {
  if (!confirm('Delete this category and its packs?')) return
  await $fetch(`/api/admin/categories/${id}`, { method: 'DELETE', headers: headers.value })
  await load()
}

async function removePack(id: string): Promise<void> {
  if (!confirm('Delete this pack and its R2 assets?')) return
  await $fetch(`/api/admin/packs/${id}`, { method: 'DELETE', headers: headers.value })
  await load()
}

function setFile(type: 'pack' | 'cursor' | 'pointer', event: Event): void {
  const input = event.target as HTMLInputElement
  files[type] = input.files?.[0]
}

onMounted(() => {
  token.value = localStorage.getItem('cursor-admin-token') || ''
})
</script>

<template>
  <main class="admin-page">
    <div class="admin-shell">
      <header class="admin-header">
        <div><p class="admin-kicker">CUSTOM CURSOR</p><h1>Content admin</h1><p>Manage the category and pack data returned to the browser extension.</p></div>
        <NuxtLink to="/" class="admin-link">View website</NuxtLink>
      </header>

      <section class="admin-panel admin-auth">
        <label>Admin token<input v-model="token" type="password" placeholder="NUXT_ADMIN_TOKEN" /></label>
        <button class="admin-button" type="button" @click="load">Load data</button>
        <p v-if="error" class="admin-error">{{ error }}</p>
        <p v-if="message" class="admin-success">{{ message }}</p>
      </section>

      <div class="admin-columns">
        <section class="admin-panel">
          <h2>Create category</h2>
          <form class="admin-form" @submit.prevent="createCategory">
            <input v-model="categoryForm.name" required placeholder="Name e.g. San-X" />
            <input v-model="categoryForm.slug" required pattern="[a-z0-9-]+" placeholder="Slug e.g. san-x" />
            <input v-model.number="categoryForm.sort_order" type="number" placeholder="Sort order" />
            <button class="admin-button" type="submit">Create category</button>
          </form>
          <ul class="admin-list"><li v-for="category in categories" :key="category.id"><span><strong>{{ category.name }}</strong><small>{{ category.slug }}</small></span><button class="delete-button" type="button" @click="removeCategory(category.id)">Delete</button></li></ul>
        </section>

        <section class="admin-panel">
          <h2>Create cursor pack</h2>
          <form class="admin-form" @submit.prevent="createPack">
            <select v-model="packForm.category_id" required><option value="" disabled>Select category</option><option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option></select>
            <input v-model="packForm.name" required placeholder="Pack name" />
            <input v-model="packForm.slug" required pattern="[a-z0-9-]+" placeholder="Pack slug" />
            <textarea v-model="packForm.description" placeholder="Description" />
            <label>Pack image<input type="file" accept="image/*" @change="setFile('pack', $event)" /></label>
            <label>Cursor image<input type="file" accept="image/*" required @change="setFile('cursor', $event)" /></label>
            <label>Pointer image<input type="file" accept="image/*" required @change="setFile('pointer', $event)" /></label>
            <button class="admin-button" type="submit">Create pack</button>
          </form>
          <ul class="admin-list"><li v-for="pack in packs" :key="pack.id"><span><strong>{{ pack.name }}</strong><small>{{ pack.category_name }} · {{ pack.slug }}</small></span><button class="delete-button" type="button" @click="removePack(pack.id)">Delete</button></li></ul>
        </section>
      </div>
    </div>
  </main>
</template>
