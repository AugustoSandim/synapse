# Synapse

Server-Driven UI (SDUI) monorepo for rendering dynamic screens from validated JSON contracts. The client maps backend-defined node trees to registered React components, with per-node fault isolation so one failing widget does not take down the screen.

## Packages

| Package | Name | Description |
| --- | --- | --- |
| [`packages/sdui-engine`](packages/sdui-engine) | `@synapse/sdui-engine` | Zod schemas, component registry, recursive renderer, and per-node error boundaries |
| [`packages/ui-core`](packages/ui-core) | `@synapse/ui-core` | Presentational React components (`Container`, `HeroBanner`, `MediaCarousel`) |
| [`packages/design-tokens`](packages/design-tokens) | `@synapse/design-tokens` | Design tokens (Style Dictionary → CSS variables + TypeScript) |
| [`tooling/tsconfig`](tooling/tsconfig) | `@synapse/tsconfig` | Shared TypeScript configs |

Docs related to the runtime contract live under [`docs/rfc`](docs/rfc).

## Architecture

```
Backend JSON (SDUIScreen)
        │
        ▼
 Zod validation (SDUIScreenSchema / SDUINodeSchema)
        │
        ▼
 SDUIProvider (component registry)
        │
        ▼
 SDUINodeRenderer (recursive)
        ├── Known type  → registered React component + NodeErrorBoundary
        └── Unknown type → FallbackUnknownNode (dev warning; null in production)
```

A screen payload looks like:

```json
{
  "screen": "home",
  "version": "1.0.0",
  "root": {
    "id": "root-1",
    "type": "Container",
    "props": { "direction": "vertical", "spacing": "medium" },
    "children": [
      {
        "id": "hero-1",
        "type": "HeroBanner",
        "props": {
          "title": "Featured Title",
          "badge": "New",
          "action": { "url": "https://example.com/watch", "label": "Watch Now" }
        },
        "children": []
      }
    ]
  }
}
```

## Requirements

- Node.js `>= 20`
- pnpm `>= 9`

## Getting started

```bash
pnpm install
pnpm build
pnpm test
```

## Scripts

| Command | Description |
| --- | --- |
| `pnpm build` | Build all packages (Turbo) |
| `pnpm dev` | Run package `dev` tasks |
| `pnpm test` | Run Vitest suites |
| `pnpm typecheck` | Type-check all packages |
| `pnpm lint` | Lint all packages |
| `pnpm clean` | Remove build artifacts and `node_modules` |

## Usage sketch

```tsx
import {
  SDUIProvider,
  SDUINodeRenderer,
  SDUIScreenSchema,
} from "@synapse/sdui-engine";
import { Container, HeroBanner, MediaCarousel } from "@synapse/ui-core";

const registry = {
  Container,
  HeroBanner,
  MediaCarousel,
};

const screen = SDUIScreenSchema.parse(payloadFromApi);

export function Screen() {
  return (
    <SDUIProvider registry={registry}>
      <SDUINodeRenderer node={screen.root} />
    </SDUIProvider>
  );
}
```

## License

MIT © Augusto Sandim
