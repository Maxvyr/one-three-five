# Repository Guidelines

## Project Structure & Module Organization

- `app/`: Next.js App Router pages, layout, and global styles.
- `components/`: Reusable UI. Prefer `components/ui/*` for primitives.
- `hooks/`: React hooks (e.g., `use-mobile.ts`).
- `lib/`: Utilities and helpers (e.g., `utils.ts`).
- `public/`: Static assets.
- Path alias: import from `@/*` (see `tsconfig.json`).

## Build, Test, and Development Commands

- Install: `pnpm install` (pnpm is preferred; lockfile is `pnpm-lock.yaml`).
- Dev: `pnpm dev` — runs Next.js with Turbopack at `http://localhost:3000`.
- Lint: `pnpm lint` — ESLint (Next + TypeScript rules).
- Build: `pnpm build` — production build (Turbopack).
- Start: `pnpm start` — serve the production build.

## Coding Style & Naming Conventions

- Language: TypeScript with `strict` enabled.
- Linting: ESLint extends `next/core-web-vitals` and `next/typescript` (`eslint.config.mjs`). Fix issues before pushing.
- Indentation: 2 spaces; keep lines concise and readable.
- Components: functional components; colocate styles via Tailwind classes.
- Filenames: use kebab-case for files (`components/ui/alert-dialog.tsx`), hooks as `use-*.ts`.
- Imports: prefer alias `@/...` over relative `../../..`.

## Testing Guidelines

- Tests are not configured yet. If adding tests, prefer:
  - Unit: Vitest + React Testing Library; name files `*.test.ts(x)` next to sources or in `__tests__/`.
  - E2E: Playwright under `e2e/`.
- Keep tests deterministic; avoid snapshots for complex UI unless justified.

## Commit & Pull Request Guidelines

- Commits: short imperative subject (e.g., `feat: add progress chart`). Group related changes.
- Branches: `feat/*`, `fix/*`, `chore/*` recommended.
- PRs: include a clear description, linked issues (`Closes #123`), before/after screenshots for UI, and test/verification steps.
- Pre-flight: run `pnpm lint` and `pnpm build` locally; ensure no type errors.

## Security & Configuration Tips

- Secrets: use `.env.local` for runtime secrets; do not commit env files.
- Dependencies: prefer audited packages; remove unused deps when possible.
- Accessibility: follow WCAG basics; leverage Radix UI primitives and `next/image` where applicable.
