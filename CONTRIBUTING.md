# Contributing to @fapost/vite-plugin-solution

The preset follows the process of [FaPost Core](https://github.com/fapost-lab/core); the full guide is
[Contributing](https://docs.fapost.in/contributing/overview) on docs.fapost.in. The short version:

## Branches and pull requests

- `main` is the only long-lived branch and is releasable at every commit. Work on short-lived branches
  (`feat/…`, `fix/…`, `chore/…`, `docs/…`, `refactor/…`) and reach `main` through a squash-merged pull request.
- Titles and commits use [Conventional Commits](https://docs.fapost.in/contributing/commits).
- Before opening a pull request, run what CI runs: `npm test`.
- A change a Solution author can see gets a line under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md), in Added,
  Changed or Fixed; a breaking one starts with `**BREAKING:**` and goes into the next minor.
- A first pull request accepts the FaPost [Contributor License Agreement](https://github.com/fapost-lab/core/blob/main/CLA.md)
  with the comment the CLA check asks for. You keep the copyright in what you contribute.

## Rules of the preset

- The contract it builds for belongs to Core: [Console UI](https://docs.fapost.in/extending/console-ui). Each rule in
  `src/contract.js` names the class in Core or Foundation it mirrors; change it together with that class, never
  ahead of it.
- Runtime code imports Node built-ins only. A Solution may install the preset through a `file:` link, and an import
  of `vite` would then resolve from the preset's directory instead of the Solution's.
- Plain ES modules with types in `index.d.ts`; keep the two in step.
- Tests run real Vite builds of small Solutions in a temporary directory (`test/build.test.js`); a change to the
  output gets a test there.

## Releases

A release is a tag `v<version>` on `main` that equals `version` in `package.json`; the version bump and its CHANGELOG
section land in a pull request first. Pushing the tag runs `.github/workflows/release.yml`, which checks, publishes to
npm with provenance and creates the GitHub Release. Only maintainers push tags.
