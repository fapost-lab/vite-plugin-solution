# @fapost/vite-plugin-solution

The Vite preset a [FaPost](https://docs.fapost.in) Solution builds its console UI with. It turns the Solution's Vue
pages and components into the prebuilt bundle Core publishes — hashed ES modules and CSS in `dist/` — and writes
`dist/fapost-ui.json`, the declaration Core reads. The contract it builds for is
[Console UI](https://docs.fapost.in/extending/console-ui) on docs.fapost.in.

## Install

```bash
npm install --save-dev @fapost/vite-plugin-solution vite @vitejs/plugin-vue vue @inertiajs/vue3 @fapost/ui
```

Pin `vue`, `@inertiajs/vue3` and `@fapost/ui` at the versions the Core you target ships: the bundle is checked
against them at build time, and the ranges in `fapost-ui.json` come from them.

## Use

```js
// vite.config.js
import fapostSolution from '@fapost/vite-plugin-solution'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
    plugins: [
        vue(),
        fapostSolution({
            pages: { 'Board/Index': 'resources/js/pages/Board/Index.vue' },
            components: { 'Widgets/Stats': 'resources/js/components/Widgets/Stats.vue' },
        }),
    ],
})
```

`vite build` then writes:

```
dist/
├── assets/board-index-<hash>.js
├── assets/widgets-stats-<hash>.js
├── assets/<id>-<hash>.css        (when the code imports CSS)
└── fapost-ui.json
```

```json
{
    "schema": 1,
    "solution": "showcase",
    "kit": "^0.1",
    "vue": "^3.5",
    "inertia": "^3.7",
    "pages": { "Board/Index": "assets/board-index-4c1d2a.js" },
    "components": { "Widgets/Stats": "assets/widgets-stats-2f6a11.js" },
    "css": ["assets/showcase-8f3d2c.css"]
}
```

Point the Solution's manifest at it with `"ui": "dist/fapost-ui.json"` in `extra.fapost`, and commit `dist/`: the
image that runs Core has no Node.

### Rebuilding on save

```bash
npx vite build --watch
```

Every save rebuilds `dist/` and rewrites `fapost-ui.json`, after the modules it lists are on disk, so a reader never
finds it pointing at a file that is not there yet. A Core that has the Solution installed from a checkout publishes
each new build with `php artisan solutions:watch`, and a page reload shows it: see
[Developing against a running Core](https://docs.fapost.in/extending/console-ui#developing-against-a-running-core).

### Options

| Option | Default | Meaning |
|---|---|---|
| `pages` | `{}` | Inertia pages, rendered as `<id>::<Path>`: `Path` => source file, relative to the project root |
| `components` | `{}` | Components mounted on Core's screens (actions, widgets, settings tabs, columns): the same shape |
| `id` | `extra.fapost.id` of `composer.json` | The Solution id |
| `outDir` | `dist` | Where the bundle and `fapost-ui.json` go |

A `Path` is PascalCase segments joined by `/` (`Home`, `Board/Index`), without the `<id>::` prefix. Pages and
components together name at least one module.

## What it does

- **Builds in library mode**, one ES module per page and component, whose default export is the Vue component;
  files are named `assets/<path in lower case, "/" as "-">-<hash>.js`.
- **Leaves the shared packages to the console.** `vue`, `@inertiajs/vue3`, `@fapost/ui` and every subpath listed in
  the installed kit's `surface.json` stay bare imports, which the console's import map points at its own copies: one
  Vue, one Inertia router and one kit on the page. Any other import of those packages — `@fapost/ui/styles.css`, a
  kit module outside its public surface, `vue/server-renderer` — fails the build, because the browser could not
  resolve it.
- **Bundles everything else.** The Solution's own npm dependencies go into its modules, and `process.env.NODE_ENV`
  is replaced, as an application build would.
- **Writes `fapost-ui.json` from the build**: the modules that were actually emitted, the CSS files, and the `kit`,
  `vue` and `inertia` ranges as `^<major>.<minor>` of the installed versions. Core refuses to activate the Solution
  when its own versions fall outside them.
- **Refuses what Core would not publish**: a file whose name is not letters, digits, `.`, `_` and `-`, or whose type
  is not one Core copies (`js`, `mjs`, `css`, `map`, fonts and raster images). `public/` is not copied; import
  assets from the code instead.

## Styles

A Solution styles its own components and adds no global CSS: prefix its classes with its id, and do not override the
kit's. With Tailwind, import its theme and utilities but not its preflight, which would restyle the whole console:

```css
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
```

## Versioning

While the major version is `0`, a minor release (`0.MINOR.0`) may change the output or the options and says so in
[CHANGELOG.md](CHANGELOG.md) with **BREAKING:**; a patch release only adds and fixes.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Contributions are licensed under Apache-2.0 and need the Contributor Licence
Agreement, which a bot asks you to sign on your first pull request.

## License

Apache-2.0, see [LICENSE](LICENSE).
