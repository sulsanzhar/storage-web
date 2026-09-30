<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing code. Heed deprecation notices.

This block is managed by Next.js.

<!-- END:nextjs-agent-rules -->

# Project rules

## TypeScript

Use TypeScript throughout the application.

Application source files must use `.ts` or `.tsx`.

- `strict` is enabled.
- `noUncheckedIndexedAccess` is enabled.
- Do not use `any`, `@ts-ignore`, or `@ts-expect-error`.
- Use `import type` for type-only imports.

## Code comments

Write comments only when they explain a non-obvious reason, workaround, or constraint.

Do not narrate what the code already makes clear.

## Language

Code, identifiers, comments, documentation, commit messages, error messages, and test names are written in English.

User-facing translations live in:

- `messages/en.json`
- `messages/kk.json`
- `messages/ru.json`

All translatable user-facing copy must use translation keys.

## i18n

Use `next-intl`.

Locales:

- `en` — default
- `kk`
- `ru`

All localized routes live under:

`src/app/[locale]/`

Use navigation helpers from:

`@/i18n/navigation`

Do not import localized navigation directly from `next/link` or `next/navigation`.

Locale routing is handled in `src/proxy.ts`.

Keep Proxy lightweight. Authorization and permission checks belong near data access.

## Structure

`src/app/` contains routes and layouts.

Keep pages thin and compose them from:

`src/features/<domain>/`

A feature may contain:

- `components/`
- `actions.ts`
- `queries.ts`
- `schemas.ts`
- `types.ts`

Shared components belong in:

- `src/components/ui/`
- `src/components/layout/`

Use Server Components by default.

Add `"use client"` only when client-side interactivity or browser APIs are required.

## Backend

The backend is a separate NestJS repository. Do not add backend-only code to this project.

## Styling

Use SCSS Modules.

Component styles should be colocated with their components using:

`*.module.scss`

Theme values that can change at runtime belong in CSS variables.

Shared compile-time values such as breakpoints, spacing, and radii belong in:

`src/styles/_variables.scss`

Reusable SCSS logic belongs in:

`src/styles/_mixins.scss`

Do not use Tailwind.
