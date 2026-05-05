# buddy

Tiny Tamagotchi-like pixel pet built with TypeScript and Vite.

Buddy stores its state in `localStorage`. The app uses local browser time to choose the park's time of day and to calculate how much time passed since the last visit.

## Current scope

- Starting baby form
- Pixel-art park environment
- Local elapsed-time simulation
- Feed interaction
- Evolution-tree foundations for later forms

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

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds the app and deploys it to GitHub Pages.

Expected Pages URL:

`https://wackyweasel.github.io/buddy/`