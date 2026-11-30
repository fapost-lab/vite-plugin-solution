// The console extension contract of FaPost Core, as far as a build can check it. Each rule names the place in Core or
// Foundation it mirrors, so a change there has one place to change here:
// https://docs.fapost.in/extending/console-ui

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** The packages the console supplies through its import map: one Vue, one Inertia router, one kit on the page. */
export const VUE = 'vue'
export const INERTIA = '@inertiajs/vue3'
export const KIT = '@fapost/ui'

/** The only `fapost-ui.json` schema Core reads (Foundation `UiBundleSchema`). */
export const SCHEMA = 1

/** A Solution id (Foundation `ManifestSchema::ID_PATTERN`). */
export const ID_PATTERN = /^[a-z][a-z0-9_]{1,31}$/

/** A key of `pages` and `components`: PascalCase segments joined by "/" (Foundation `ConsoleNames::PATH_PATTERN`). */
export const PATH_PATTERN = /^[A-Z][A-Za-z0-9]*(\/[A-Z][A-Za-z0-9]*)*$/

/** A file of the bundle: letters, digits, ".", "_" and "-", no segment starting with "." (Foundation `PackagePath`). */
export const FILE_PATTERN = /^(?!\.)[A-Za-z0-9._-]+(\/(?!\.)[A-Za-z0-9._-]+)*$/

/**
 * The file types Core publishes from a bundle (Core `SolutionUiBundleReader::STATIC_EXTENSIONS`). Anything else stays
 * behind at publication, so a bundle that needs it would break in the browser.
 */
export const PUBLISHED_EXTENSIONS = [
    'js', 'mjs', 'css', 'map', 'woff', 'woff2', 'ttf', 'otf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico',
]

export class ContractError extends Error {
    constructor(message) {
        super(`[@fapost/vite-plugin-solution] ${message}`)
        this.name = 'ContractError'
    }
}

/**
 * The file name stem of a page or component: its path in lower case, "/" turned into "-" (`Board/Index` gives
 * `board-index`). Case is not split, so `BoardIndex` and `Board/Index` stay apart.
 */
export function entryName(path) {
    return path.toLowerCase().replaceAll('/', '-')
}

/**
 * Checks the options and returns the Rolldown entries, keyed by entry name, with the page or component each stands for.
 *
 * @returns {Map<string, {kind: 'pages' | 'components', path: string, file: string}>}
 */
export function entriesOf(id, pages = {}, components = {}) {
    if (id === undefined || id === null) {
        throw new ContractError(
            'No Solution id: set `extra.fapost.id` in composer.json at the project root, or pass the `id` option.',
        )
    }

    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
        throw new ContractError(
            `The Solution id ${JSON.stringify(id)} is not valid: a lower-case letter, then 1 to 31 lower-case letters, digits or "_".`,
        )
    }

    const entries = new Map()

    for (const [kind, map] of [['pages', pages], ['components', components]]) {
        if (map === null || typeof map !== 'object' || Array.isArray(map)) {
            throw new ContractError(`\`${kind}\` must be an object of Path => source file.`)
        }

        for (const [path, file] of Object.entries(map)) {
            if (!PATH_PATTERN.test(path)) {
                throw new ContractError(
                    `${kind} key "${path}" must be PascalCase segments joined by "/", without the "${id}::" prefix.`,
                )
            }

            if (typeof file !== 'string' || file === '') {
                throw new ContractError(`${kind} "${path}" must name its source file.`)
            }

            const name = entryName(path)
            const taken = entries.get(name)

            if (taken !== undefined) {
                throw new ContractError(
                    `${kind} "${path}" and ${taken.kind} "${taken.path}" would both be built as "${name}"; rename one of them.`,
                )
            }

            entries.set(name, { kind, path, file })
        }
    }

    if (entries.size === 0) {
        throw new ContractError('Declare at least one page or component.')
    }

    return entries
}

/** Finds `node_modules/<name>/<file>` in `root` or its nearest ancestor that has it, as Node resolves a package. */
export function findInstalled(root, name, file = 'package.json') {
    let dir = root

    for (;;) {
        const candidate = join(dir, 'node_modules', name, file)

        if (existsSync(candidate)) {
            return candidate
        }

        const parent = dirname(dir)

        if (parent === dir) {
            return null
        }

        dir = parent
    }
}

/** The range a bundle declares for an installed version: `^<major>.<minor>` (`3.5.43` gives `^3.5`). */
export function rangeOf(version) {
    const found = /^v?(\d+)\.(\d+)\./.exec(String(version))

    if (found === null) {
        throw new ContractError(`Cannot read the version "${version}".`)
    }

    return `^${found[1]}.${found[2]}`
}

/** The range of one installed package, read from its `package.json` beside the project. */
export function builtAgainst(root, name) {
    const file = findInstalled(root, name)

    if (file === null) {
        throw new ContractError(
            `${name} is not installed. Add it to devDependencies at the version the target Core ships, so the bundle is built and checked against it.`,
        )
    }

    return rangeOf(JSON.parse(readFileSync(file, 'utf8')).version)
}

/** The public subpaths of the installed kit, from its `surface.json` (the list Core's import map maps). */
export function kitSubpaths(root) {
    const file = findInstalled(root, KIT, 'surface.json')

    if (file === null) {
        throw new ContractError(`${KIT} is not installed, or has no surface.json. Add it to devDependencies.`)
    }

    const { subpaths } = JSON.parse(readFileSync(file, 'utf8'))

    if (!Array.isArray(subpaths) || !subpaths.every((subpath) => typeof subpath === 'string')) {
        throw new ContractError(`${file} has no list of subpaths.`)
    }

    return subpaths
}

/** Every specifier the console's import map maps, so every one a bundle keeps external (Core `SolutionImportMap`). */
export function sharedSpecifiers(subpaths) {
    return [VUE, INERTIA, KIT, ...subpaths.map((subpath) => `${KIT}/${subpath}`)]
}

/**
 * Whether a specifier belongs to one of the shared packages: such an import either is in the import map or cannot
 * work in the console.
 */
export function isSharedPackage(specifier) {
    return [VUE, INERTIA, KIT].some((name) => specifier === name || specifier.startsWith(`${name}/`))
}

/** Why a file of the bundle cannot be published, or null when it can. */
export function unpublishable(fileName) {
    if (!FILE_PATTERN.test(fileName)) {
        return 'its name may use only letters, digits, ".", "_" and "-", with no segment starting with "."'
    }

    const extension = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase() : ''

    if (!PUBLISHED_EXTENSIONS.includes(extension)) {
        return `Core publishes only ${PUBLISHED_EXTENSIONS.map((type) => `.${type}`).join(', ')}`
    }

    return null
}

/**
 * `fapost-ui.json` in the order and form Core documents: fields `schema`, `solution`, the three ranges, `pages`, then
 * `components` and `css` when there are any.
 */
export function manifestJson({ id, ranges, pages, components, css }) {
    const manifest = {
        schema: SCHEMA,
        solution: id,
        kit: ranges.kit,
        vue: ranges.vue,
        inertia: ranges.inertia,
        pages,
    }

    if (Object.keys(components).length > 0) {
        manifest.components = components
    }

    if (css.length > 0) {
        manifest.css = [...css].sort()
    }

    return `${JSON.stringify(manifest, null, 4)}\n`
}
