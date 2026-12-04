# Nuxt Starter Template

[![Nuxt UI](https://img.shields.io/badge/Made%20with-Nuxt%20UI-00DC82?logo=nuxt&labelColor=020420)](https://ui.nuxt.com)

Use this template to get started with [Nuxt UI](https://ui.nuxt.com) quickly.

- [Live demo](https://starter-template.nuxt.dev/)
- [Documentation](https://ui.nuxt.com/docs/getting-started/installation/nuxt)

<a href="https://starter-template.nuxt.dev/" target="_blank">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://ui.nuxt.com/assets/templates/nuxt/starter-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://ui.nuxt.com/assets/templates/nuxt/starter-light.png">
    <img alt="Nuxt Starter Template" src="https://ui.nuxt.com/assets/templates/nuxt/starter-light.png" width="830" height="466">
  </picture>
</a>

> The starter template for Vue is on https://github.com/nuxt-ui-templates/starter-vue.

## Quick Start

```bash [Terminal]
npm create nuxt@latest -- -t ui
```

## Deploy your own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-name=starter&repository-url=https%3A%2F%2Fgithub.com%2Fnuxt-ui-templates%2Fstarter&demo-image=https%3A%2F%2Fui.nuxt.com%2Fassets%2Ftemplates%2Fnuxt%2Fstarter-dark.png&demo-url=https%3A%2F%2Fstarter-template.nuxt.dev%2F&demo-title=Nuxt%20Starter%20Template&demo-description=A%20minimal%20template%20to%20get%20started%20with%20Nuxt%20UI.)

## Setup

Make sure to install the dependencies:

```bash
pnpm install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
pnpm dev
```

## Production

Build the application for production:

```bash
pnpm build
```

Locally preview production build:

```bash
pnpm preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## Renovate integration

Install [Renovate GitHub app](https://github.com/apps/renovate/installations/select_target) on your repository and you are good to go.
# Custom Cursor website

Nuxt website for cursor categories and packs. The public pack response intentionally matches the original extension schema:

```text
category { id, name, slug, image, items[] }
pack     { id, name, image, cursor, pointer }
cursor   { id, name, path, width, height, offsetX, offsetY }
pointer  { id, name, path, width, height, offsetX, offsetY }
```

## Cloudflare setup

1. Create a D1 database and an R2 bucket.
2. Put their identifiers in [wrangler.toml](./wrangler.toml).
3. Replace `NUXT_ADMIN_TOKEN` in `wrangler.toml` with a secret value. For production, prefer `wrangler secret put NUXT_ADMIN_TOKEN`.
4. Apply the migration:

```bash
wrangler d1 migrations apply custom-cursor-db --remote
```

5. Build and deploy the Nuxt Cloudflare worker:

```bash
pnpm install
pnpm build
wrangler deploy
```

The API requires these Cloudflare bindings:

- `DB`: D1 database
- `CURSOR_ASSETS`: R2 bucket

## Admin CRUD

Open `/admin`, enter the same `NUXT_ADMIN_TOKEN`, then create a category and a pack. A pack needs three images:

- pack preview image;
- cursor image;
- pointer image.

The admin endpoints are protected by `x-admin-token`:

- `GET/POST /api/admin/categories`
- `PATCH/DELETE /api/admin/categories/:id`
- `GET/POST /api/admin/packs`
- `PATCH/DELETE /api/admin/packs/:id`

Public collection data is available at `GET /api/collections/:slug`. The website uses that response before calling the extension's `install_collection` action, so the extension stores the pack under the correct category in `collection`. It is intentionally not written to `myCollection`, which the original extension reserves for user-uploaded packs.
