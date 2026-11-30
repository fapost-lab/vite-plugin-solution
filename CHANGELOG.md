# Changelog

Notable changes to `@fapost/vite-plugin-solution`. Versions follow [Semantic Versioning](https://semver.org/). While
the major version is `0`, a minor release (`0.MINOR.0`) is the one that may change the output or the options, and
says so here with **BREAKING:**; a patch release (`0.x.PATCH`) only adds and fixes.

## Unreleased

### Fixed

- `fapost-ui.json` is written once the modules it lists are on disk (in `writeBundle`, through a temporary file renamed
  into place) rather than emitted with them, so a Core publishing the builds of `vite build --watch` never reads one
  that lists a file not written yet. A build with `build.write: false` still returns it with the bundle.

## 0.1.1

No change to the preset. The first release published from CI through npm Trusted Publishing, with a provenance
statement; 0.1.0 was published by hand and carries none.

## 0.1.0

The first release: the preset that replaces a Solution's hand-written Vite configuration and manifest script.

### Added

- `fapostSolution({ pages, components, id, outDir })`: builds one ES module per page and component into `dist/assets/`
  and writes `dist/fapost-ui.json` from the build, with the Solution id from `composer.json` by default and the `kit`,
  `vue` and `inertia` ranges of the installed packages.
- `vue`, `@inertiajs/vue3`, `@fapost/ui` and the kit subpaths in its `surface.json` stay external; any other import of
  those packages fails the build.
- The build fails on a file Core would not publish, and replaces `process.env.NODE_ENV` in the Solution's own
  dependencies.
