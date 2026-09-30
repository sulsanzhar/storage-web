# Storage Spaces

A peer-to-peer platform for renting storage space: people with unused space (garage, basement, room) rent it to people who need a place to keep their things.

Diploma project, IITU. This repository is the web frontend; the API lives in a separate NestJS repository.

Planned: search and filters, booking and online payment, owner listings, and an AI assistant that estimates the storage size you need.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript
- SCSS Modules
- `next-intl` with `en` (default), `kk` and `ru`
- ESLint, Prettier, Husky + lint-staged

## Getting started

Requires Node.js 22.18 or newer (see `.nvmrc`).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. You are redirected to a locale prefix (`/en`, `/kk` or `/ru`). Set `API_URL` in `.env.local` to the running backend.

## Scripts

| Command                | Description                       |
| ---------------------- | --------------------------------- |
| `npm run dev`          | Start the dev server              |
| `npm run build`        | Production build                  |
| `npm run start`        | Run the production build          |
| `npm run lint`         | ESLint                            |
| `npm run typecheck`    | TypeScript check without emitting |
| `npm run format`       | Format the repo with Prettier     |
| `npm run format:check` | Check formatting without changes  |

A pre-commit hook runs ESLint and Prettier on staged files (`lint-staged.config.ts`).

## Project structure

```
messages/          Translations (en, kk, ru)
src/
  app/[locale]/    Localized routes: (public), (auth), (dashboard), error and not-found pages
  components/      Shared UI and layout components
  features/        Domain modules (placeholders for now)
  i18n/            Routing, request config, locale-aware navigation
  lib/api/         Server-only client for the backend API
  styles/          SCSS variables, mixins, global styles
  types/           Ambient types
  proxy.ts         Locale routing (Next.js 16 name for middleware)
```

Project rules are in [`AGENTS.md`](AGENTS.md).
