import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { build } from 'vite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import fapostSolution from '../src/index.js'

/**
 * Real Vite builds of a small Solution in a temporary directory. The shared packages are stubs with only a
 * package.json (and the kit's surface.json): they are external, so the build never reads their code.
 */
let root

const write = (file, content) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), typeof content === 'string' ? content : JSON.stringify(content))
}

const run = (options) =>
    build({ root, configFile: false, logLevel: 'silent', plugins: [fapostSolution(options)] })

const dist = (file) => readFileSync(join(root, 'dist', file), 'utf8')

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'fapost-solution-'))

    write('composer.json', { name: 'acme/showcase', extra: { fapost: { schema: 1, id: 'showcase' } } })
    write('node_modules/vue/package.json', { name: 'vue', version: '3.5.43' })
    write('node_modules/@inertiajs/vue3/package.json', { name: '@inertiajs/vue3', version: '3.7.1' })
    write('node_modules/@fapost/ui/package.json', { name: '@fapost/ui', version: '0.1.2' })
    write('node_modules/@fapost/ui/surface.json', { subpaths: ['components/button', 'lib/utils'] })
    // The Solution's own dependency: it goes into the bundle.
    write('node_modules/left-pad/package.json', { name: 'left-pad', version: '1.0.0', type: 'module', main: 'index.js' })
    write('node_modules/left-pad/index.js', "export const pad = (value) => `__${value}`\n")

    write(
        'src/Board.js',
        [
            "import { ref } from 'vue'",
            "import { router } from '@inertiajs/vue3'",
            "import { Button } from '@fapost/ui/components/button'",
            "import { pad } from 'left-pad'",
            "import './board.css'",
            'export default { name: "Board", setup: () => ({ count: ref(0), router, Button, label: pad("x"), mode: process.env.NODE_ENV }) }',
        ].join('\n'),
    )
    write('src/board.css', '.showcase-board { color: red }\n')
    write('src/Stats.js', "import { cn } from '@fapost/ui/lib/utils'\nexport default { name: 'Stats', cn }\n")
})

afterEach(() => {
    rmSync(root, { recursive: true, force: true })
})

describe('the bundle', () => {
    it('writes fapost-ui.json from what was built, with the id from composer.json and the installed ranges', async () => {
        await run({ pages: { 'Board/Index': 'src/Board.js' }, components: { 'Widgets/Stats': 'src/Stats.js' } })

        const manifest = JSON.parse(dist('fapost-ui.json'))
        const assets = readdirSync(join(root, 'dist', 'assets')).sort()

        expect(manifest).toEqual({
            schema: 1,
            solution: 'showcase',
            kit: '^0.1',
            vue: '^3.5',
            inertia: '^3.7',
            pages: { 'Board/Index': expect.stringMatching(/^assets\/board-index-[\w-]+\.js$/) },
            components: { 'Widgets/Stats': expect.stringMatching(/^assets\/widgets-stats-[\w-]+\.js$/) },
            css: [expect.stringMatching(/^assets\/showcase-[\w-]+\.css$/)],
        })
        expect(assets).toEqual(
            [manifest.pages['Board/Index'], manifest.components['Widgets/Stats'], manifest.css[0]].map((file) => file.slice(7)).sort(),
        )
        expect(dist(manifest.css[0])).toContain('.showcase-board')
    })

    it('keeps the shared specifiers as bare imports and bundles the Solution\'s own dependencies', async () => {
        await run({ pages: { 'Board/Index': 'src/Board.js' } })

        const page = dist(JSON.parse(dist('fapost-ui.json')).pages['Board/Index'])

        expect(page).toMatch(/from "vue"/)
        expect(page).toMatch(/from "@inertiajs\/vue3"/)
        expect(page).toMatch(/from "@fapost\/ui\/components\/button"/)
        expect(page).not.toMatch(/from "left-pad"/)
        expect(page).toContain('__')
        expect(page).not.toContain('process.env')
        expect(page).toContain('"production"')
    })

    it('writes fapost-ui.json after the modules it lists, never with them', async () => {
        let seen
        // A plain plugin's writeBundle runs after Rolldown wrote the files and before the preset's.
        const looks = {
            name: 'looks',
            writeBundle(_output, bundle) {
                seen = {
                    modules: Object.keys(bundle).filter((file) => file.endsWith('.js')).every((file) => existsSync(join(root, 'dist', file))),
                    manifest: existsSync(join(root, 'dist', 'fapost-ui.json')) || 'fapost-ui.json' in bundle,
                }
            },
        }

        await build({ root, configFile: false, logLevel: 'silent', plugins: [looks, fapostSolution({ pages: { Home: 'src/Stats.js' } })] })

        expect(seen).toEqual({ modules: true, manifest: false })
        expect(readdirSync(join(root, 'dist')).sort()).toEqual(['assets', 'fapost-ui.json'])
    })

    it('returns fapost-ui.json with the bundle when nothing is written', async () => {
        const result = await build({
            root,
            configFile: false,
            logLevel: 'silent',
            build: { write: false },
            plugins: [fapostSolution({ pages: { Home: 'src/Stats.js' } })],
        })

        const manifest = [result].flat().flatMap((output) => output.output).find((file) => file.fileName === 'fapost-ui.json')

        expect(JSON.parse(manifest.source).pages.Home).toMatch(/^assets\/home-[\w-]+\.js$/)
        expect(existsSync(join(root, 'dist'))).toBe(false)
    })

    it('takes an explicit id over composer.json and writes into another directory', async () => {
        await build({
            root,
            configFile: false,
            logLevel: 'silent',
            plugins: [fapostSolution({ id: 'other', outDir: 'build/ui', pages: { Home: 'src/Stats.js' } })],
        })

        const manifest = JSON.parse(readFileSync(join(root, 'build/ui/fapost-ui.json'), 'utf8'))

        expect(manifest.solution).toBe('other')
        expect(manifest.pages.Home).toMatch(/^assets\/home-[\w-]+\.js$/)
        expect(manifest).not.toHaveProperty('components')
        expect(manifest).not.toHaveProperty('css')
    })
})

describe('a watch build', () => {
    it('rewrites fapost-ui.json after every rebuild, once the new modules are written', async () => {
        const watcher = await build({
            root,
            configFile: false,
            logLevel: 'silent',
            build: { watch: {} },
            plugins: [fapostSolution({ pages: { Home: 'src/Stats.js' } })],
        })

        // Resolves on the next finished build; a failed one rejects.
        const built = () =>
            new Promise((done, fail) => {
                const listen = (event) => {
                    if (event.code === 'BUNDLE_END') {
                        event.result?.close?.()
                    } else if (event.code === 'END' || event.code === 'ERROR') {
                        watcher.off('event', listen)
                        event.code === 'END' ? done() : fail(event.error)
                    }
                }

                watcher.on('event', listen)
            })

        try {
            await built()
            const first = JSON.parse(dist('fapost-ui.json')).pages.Home

            const next = built()
            write('src/Stats.js', "import { cn } from '@fapost/ui/lib/utils'\nexport default { name: 'Stats', cn, saved: 2 }\n")
            await next

            const second = JSON.parse(dist('fapost-ui.json')).pages.Home

            expect(second).not.toBe(first)
            expect(dist(second)).toContain('saved')
            expect(readdirSync(join(root, 'dist')).sort()).toEqual(['assets', 'fapost-ui.json'])
            expect(readdirSync(join(root, 'dist', 'assets'))).toEqual([second.slice(7)])
        } finally {
            await watcher.close()
        }
    })
})

describe('what the build refuses', () => {
    it.each([
        ['a kit subpath outside surface.json', "import '@fapost/ui/styles.css'", /"@fapost\/ui\/styles\.css" cannot be imported/],
        ['a Vue subpath', "import 'vue/server-renderer'", /"vue\/server-renderer" cannot be imported/],
    ])('%s', async (_case, line, message) => {
        write('src/Bad.js', `${line}\nexport default {}\n`)

        await expect(run({ pages: { Bad: 'src/Bad.js' } })).rejects.toThrow(message)
    })

    it('a file type Core does not publish', async () => {
        // Library mode inlines imported assets; another plugin may still emit a file.
        const emitsSvg = {
            name: 'emits-svg',
            generateBundle() {
                this.emitFile({ type: 'asset', fileName: 'assets/logo.svg', source: '<svg xmlns="http://www.w3.org/2000/svg"/>' })
            },
        }

        await expect(
            build({ root, configFile: false, logLevel: 'silent', plugins: [emitsSvg, fapostSolution({ pages: { Home: 'src/Stats.js' } })] }),
        ).rejects.toThrow(/cannot hold "assets\/logo\.svg": Core publishes only/)
    })

    it('a project without the kit installed', async () => {
        rmSync(join(root, 'node_modules/@fapost'), { recursive: true })

        await expect(run({ pages: { Home: 'src/Stats.js' } })).rejects.toThrow(/@fapost\/ui is not installed/)
    })

    it('a project without a Solution id', async () => {
        rmSync(join(root, 'composer.json'))

        await expect(run({ pages: { Home: 'src/Stats.js' } })).rejects.toThrow(/No Solution id: set `extra\.fapost\.id` in composer\.json at the project root, or pass the `id` option/)
    })
})
