# Immich Grid

Arrange photos from your [Immich](https://immich.app) library on a canvas, then export them as images or save the layout as a JSON file.

![Immich Grid screenshot](docs/screenshot.png)

## Features

- Connect to your Immich server with a URL and API key
- Browse your image library and add photos to the canvas
- Move, resize, and rotate photos freely
- Export the canvas as images, one per row
- Save and load your layout as JSON (API keys are never included)

## Requirements

- [Bun](https://bun.sh) and the [Vite+](https://viteplus.dev) `vp` CLI
- An Immich server that your browser can reach, with CORS allowing the app's address

## Getting Started

```bash
bun install
bun run dev
```

Open http://localhost:3000, then enter your Immich server URL and API key.

Your API key is stored in your browser's local storage so you don't have to re-enter it on reload. Don't use this app on a shared computer.

## Scripts

| Command                | Description                               |
| ---------------------- | ----------------------------------------- |
| `bun run dev`          | Start the development server on port 3000 |
| `bun run build`        | Build for production                      |
| `bun run build:github` | Build the static version for GitHub Pages |
| `bun run preview`      | Preview the production build              |
| `bun run lint`         | Run the linter                            |
| `bun run format`       | Format and fix code                       |
| `bun run check`        | Check formatting                          |

## Deployment

Pushes to `master` automatically deploy the static build to GitHub Pages at https://matyifkbt.github.io/immich-grid/.
Pull requests get a preview deployment.
