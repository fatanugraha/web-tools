# Dev Browser Tools

Static-first local browser tools built with Astro and React.

## Commands

```sh
npm install
npm run dev
npm run build
npm run preview
npm run test
```

Astro renders pages to static HTML by default. React is used only for tool surfaces that need client-side interaction.

## Add A Tool

1. Add metadata in `src/data/tools.ts`.
2. Create a page in `src/pages/<slug>.astro`.
3. Add a React component in `src/components/tools/` when the tool needs interactivity.

The production build lands in `dist/` and can be served as static files. The app is configured with Astro `base: "/web-tools"` so it can be published as a GitHub Pages project site at `https://<username>.github.io/web-tools/`.

`npm run test` runs the Zig WASM JSON regression test and the Playwright browser tests.

## Deploy

Push `master` or `main` to GitHub, then set the repository's Pages source to GitHub Actions. The workflow in `.github/workflows/deploy.yml` builds the static site and deploys `dist/`.
