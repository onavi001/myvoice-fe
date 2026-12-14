# myvoice-fe

MyVoice fitness app frontend: React 19, TypeScript, Vite, Redux Toolkit, Tailwind 4, Capacitor (Android).
The API lives in the sibling repo `myvoice-be`. UI text is in Spanish.

## Commands

- `npm run format` / `npm run format:check`: Prettier on `src/**/*.{ts,tsx,css}`. Do not run Prettier on other
  files under `src` (it rewrites `src/docs/*.md`).
- `npm run lint`: ESLint.
- `npx tsc --noEmit -p tsconfig.app.json`: type check.
- `npm test`: Vitest (jsdom).
- `npm run build`: `tsc -b && vite build`.

Run format, lint, tests and build before committing.

## Code

- Strict TypeScript. Avoid `any`; if it is unavoidable, isolate it and explain why.
- `src/pages/*` compose data flow and layout. `src/components/*` are reusable UI blocks and should not call the
  API directly when the data can come from slices or hooks.
- Use the shared primitives (`Button`, `Input`, `Textarea`, `Modal`, `Toast`...) before creating new ones.
- Prefer small components and hooks over large page files; extract repeated JSX.
- Handle every async state explicitly: loading, empty, error and success. Show the full-page loader only on the
  first load, not on every action.
- Forms: controlled inputs, validated before dispatching thunks. Number fields must let the user clear and retype.
- Accessibility: every field has a `<label htmlFor>` or `aria-label`; clickable things are `<button>`s
  (`type="button"` inside forms) with `aria-expanded` when they toggle; errors use `role="alert"`; icon-only
  buttons have an `aria-label`; dialogs use `role="dialog"` with a label and close with Escape.
- Do not store sensitive data in localStorage; auth tokens go through `utils/tokenStorage`. Account data kept on
  the device must be cleared on logout (`utils/accountStorage`).

## Redux store (`src/store`)

- Use `createSlice` and `createAsyncThunk`; keep state serializable and reducers pure.
- Network-backed flows keep at least `loading` and `error`.
- Thunks return typed payloads and reject with a user-safe `ThunkError` (`{ message, status }`).
- All HTTP goes through `utils/apiClient` and thunks or services; no ad-hoc `fetch` in components.
- Export typed selectors (`store/selectors.ts`) for state read in several places.
- Send the backend exactly the types its Zod validators expect (for example exercise `weight` is a number and
  `rest` a string of seconds); never send client-side temporary ids as `_id`.

## Tests

- Medium or high-risk changes need an automated test, or a manual test plan in the PR explaining why not.
- Write the test first and confirm it fails on the old code.
- Pattern: mock `utils/apiClient`
  (`vi.mock("../utils/apiClient", () => ({ apiClient: (...a) => apiClient(...a), setUnauthorizedHandler: () => {} }))`),
  then `await import` the modules under test; use `setupStore()` and seed it with `user/setUser` and
  `routine/fetchRoutines/fulfilled`. Fake backends should mirror the real backend's validation.
- Cover the states the change touches: loading, error, success.

## Commits, PRs and deploys

- Imperative, concise commit messages; one logical change per commit.
- PR description: user impact, key files, and a test plan checklist (commands run, manual checks).
- Never merge changes that break lint, tests or the build.
- Netlify publishes the `production` branch, not `main`, and every production deploy costs plan credits.
  Deploy only when asked, with the "Deploy to production" workflow (`deploy-production.yml`).
- Android users only get changes with a new app release.
