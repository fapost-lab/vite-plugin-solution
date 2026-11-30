// @fapost/vite-plugin-solution — builds the prebuilt console UI bundle of a FaPost Solution: hashed ES modules and CSS
// in dist/, with the shared packages left to the console's import map, and dist/fapost-ui.json declaring them.
// https://docs.fapost.in/extending/console-ui#building-the-bundle
//
// Runtime code imports Node built-ins only: installed through a `file:` link, the preset would otherwise resolve
// `vite` from its own directory rather than from the Solution's.

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
    ContractError,
    INERTIA,
    KIT,
    VUE,
    builtAgainst,
    entriesOf,
    isSharedPackage,
    kitSubpaths,
    manifestJson,
    sharedSpecifiers,
    unpublishable,
} from './contract.js'

export * from './contract.js'

/** The name of the declaration Core reads, next to the built files. */
export const MANIFEST_FILE = 'fapost-ui.json'

/** The Solution id from the package's own manifest, `extra.fapost.id` of composer.json at the project root. */
export function idFromComposer(root) {
    const file = join(root, 'composer.json')

    if (!existsSync(file)) {
        return undefined
    }

    return JSON.parse(readFileSync(file, 'utf8'))?.extra?.fapost?.id
}

/**
 * The preset: put it after the Vue plugin, `plugins: [vue(), fapostSolution({ pages: { Home: '...' } })]`.
 *
 * @param {import('../index').FapostSolutionOptions} options
 * @returns {import('vite').Plugin[]}
 */
export default function fapostSolution(options = {}) {
    const { pages = {}, components = {}, outDir = 'dist' } = options

    let root = process.cwd()
    let id
    let entries
    let shared
    let ranges
    let manifest
    let writes = true

    const guard = {
        name: '@fapost/vite-plugin-solution:shared',
        enforce: 'pre',
        apply: 'build',

        // Runs before Vite's own resolution: a shared specifier never reaches node_modules, and an import of a shared
        // package the import map does not map fails here instead of in the browser.
        resolveId(source) {
            if (shared.has(source)) {
                return { id: source, external: true }
            }

            if (isSharedPackage(source)) {
                this.error(
                    new ContractError(
                        `"${source}" cannot be imported: the console supplies only ${VUE}, ${INERTIA}, ${KIT} and the ${KIT} subpaths in its surface.json.`,
                    ).message,
                )
            }

            return null
        },
    }

    const build = {
        name: '@fapost/vite-plugin-solution',
        enforce: 'post',
        apply: 'build',

        config(config, env) {
            root = resolve(config.root ?? process.cwd())
            id = options.id ?? idFromComposer(root)
            entries = entriesOf(id, pages, components)
            shared = new Set(sharedSpecifiers(kitSubpaths(root)))
            ranges = { kit: builtAgainst(root, KIT), vue: builtAgainst(root, VUE), inertia: builtAgainst(root, INERTIA) }

            const input = Object.fromEntries([...entries].map(([name, entry]) => [name, resolve(root, entry.file)]))

            return {
                // Library mode leaves `process.env.NODE_ENV` for a consumer to replace; a bundle runs as it is.
                define: { 'process.env.NODE_ENV': JSON.stringify(env.mode === 'development' ? 'development' : 'production') },
                build: {
                    outDir,
                    emptyOutDir: true,
                    // Files in public/ would be copied without a hash or a check; import them from the code instead.
                    copyPublicDir: false,
                    // The CSS file is named after the Solution, like its classes.
                    lib: { entry: input, formats: ['es'], cssFileName: id },
                    rolldownOptions: {
                        external: [...shared],
                        output: {
                            entryFileNames: 'assets/[name]-[hash].js',
                            chunkFileNames: 'assets/[name]-[hash].js',
                            assetFileNames: 'assets/[name]-[hash][extname]',
                        },
                    },
                },
            }
        },

        configResolved(config) {
            writes = config.build.write !== false
        },

        generateBundle(_output, bundle) {
            const built = new Map()
            const css = []

            for (const file of Object.values(bundle)) {
                const problem = unpublishable(file.fileName)

                if (problem !== null) {
                    this.error(new ContractError(`The bundle cannot hold "${file.fileName}": ${problem}.`).message)
                }

                if (file.type === 'chunk' && file.isEntry) {
                    built.set(file.name, file.fileName)
                } else if (file.type === 'asset' && file.fileName.endsWith('.css')) {
                    css.push(file.fileName)
                }
            }

            // In the order the options declare them, so the file does not change with Rolldown's chunk order.
            const declared = { pages: {}, components: {} }

            for (const [name, entry] of entries) {
                const fileName = built.get(name)

                if (fileName === undefined) {
                    this.error(new ContractError(`No module was built for ${entry.kind} "${entry.path}".`).message)
                }

                declared[entry.kind][entry.path] = fileName
            }

            manifest = manifestJson({ id, ranges, pages: declared.pages, components: declared.components, css })

            // Nothing reaches the disk: hand it back with the bundle, as the other files are.
            if (!writes) {
                this.emitFile({ type: 'asset', fileName: MANIFEST_FILE, source: manifest })
            }
        },

        // Written once every module is on disk, and renamed into place, so `fapost-ui.json` never lists a file that is
        // not there yet: Core may read it at any moment of a `vite build --watch` rebuild. The temporary name is hidden,
        // so Core never publishes it.
        writeBundle(output) {
            if (!writes) {
                return
            }

            const dir = resolve(root, output.dir ?? outDir)
            const temporary = join(dir, `.${MANIFEST_FILE}.${process.pid}.tmp`)

            writeFileSync(temporary, manifest)
            renameSync(temporary, join(dir, MANIFEST_FILE))
        },
    }

    return [guard, build]
}
