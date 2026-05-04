# buddy

Tiny personal stash app built with TypeScript and Vite.

It stores everything in `localStorage`, so data stays in the current browser on the current device. There is no backend and nothing syncs anywhere.

## Stack

- TypeScript
- Vite
- GitHub Pages
- GitHub Actions

## Local development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Deployment

Pushing to `main` triggers the GitHub Actions workflow in `.github/workflows/deploy.yml`, which builds the app and deploys it to GitHub Pages.

Expected Pages URL after the repository is published:

`https://wackyweasel.github.io/buddy/`