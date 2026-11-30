import { describe, expect, it } from 'vitest'
import {
    ContractError,
    entriesOf,
    entryName,
    isSharedPackage,
    manifestJson,
    rangeOf,
    sharedSpecifiers,
    unpublishable,
} from '../src/contract.js'

describe('entries', () => {
    it('names an entry after its path, in lower case with "/" as "-"', () => {
        expect(entryName('Home')).toBe('home')
        expect(entryName('Board/Index')).toBe('board-index')
        expect(entryName('BoardIndex')).toBe('boardindex')
    })

    it('keeps pages and components with their kind and source', () => {
        const entries = entriesOf('hello', { Home: 'pages/Home.vue' }, { 'Widgets/Stats': 'widgets/Stats.vue' })

        expect([...entries]).toEqual([
            ['home', { kind: 'pages', path: 'Home', file: 'pages/Home.vue' }],
            ['widgets-stats', { kind: 'components', path: 'Widgets/Stats', file: 'widgets/Stats.vue' }],
        ])
    })

    it.each([
        ['an id Core would refuse', 'Hello', { Home: 'a.js' }, {}, /Solution id "Hello"/],
        ['a missing id', undefined, { Home: 'a.js' }, {}, /No Solution id: set `extra\.fapost\.id` in composer\.json/],
        ['a path that is not PascalCase', 'hello', { home: 'a.js' }, {}, /pages key "home"/],
        ['a path with the id prefix', 'hello', { 'hello::Home': 'a.js' }, {}, /without the "hello::" prefix/],
        ['an empty source', 'hello', { Home: '' }, {}, /must name its source file/],
        ['a page and a component built under one name', 'hello', { Home: 'a.js' }, { Home: 'b.js' }, /both be built as "home"/],
        ['nothing to build', 'hello', {}, {}, /at least one page or component/],
    ])('refuses %s', (_case, id, pages, components, message) => {
        expect(() => entriesOf(id, pages, components)).toThrow(ContractError)
        expect(() => entriesOf(id, pages, components)).toThrow(message)
    })
})

describe('ranges', () => {
    it('declares ^major.minor of the installed version', () => {
        expect(rangeOf('3.5.43')).toBe('^3.5')
        expect(rangeOf('0.1.0')).toBe('^0.1')
        expect(rangeOf('3.7.1-beta.2')).toBe('^3.7')
    })

    it('refuses a version it cannot read', () => {
        expect(() => rangeOf('latest')).toThrow(ContractError)
    })
})

describe('shared specifiers', () => {
    it('are the three packages and every public kit subpath, as the import map maps them', () => {
        expect(sharedSpecifiers(['components/button', 'lib/utils'])).toEqual([
            'vue',
            '@inertiajs/vue3',
            '@fapost/ui',
            '@fapost/ui/components/button',
            '@fapost/ui/lib/utils',
        ])
    })

    it('recognises any import of the shared packages, and nothing that merely starts like one', () => {
        expect(isSharedPackage('vue')).toBe(true)
        expect(isSharedPackage('vue/server-renderer')).toBe(true)
        expect(isSharedPackage('@fapost/ui/styles.css')).toBe(true)
        expect(isSharedPackage('@inertiajs/vue3/server')).toBe(true)
        expect(isSharedPackage('vue-sonner')).toBe(false)
        expect(isSharedPackage('@fapost/uikit')).toBe(false)
    })
})

describe('publishable files', () => {
    it('accepts the names and types Core publishes', () => {
        expect(unpublishable('assets/home-S2ycyEKy.js')).toBeNull()
        expect(unpublishable('assets/font-a_b.woff2')).toBeNull()
        expect(unpublishable('fapost-ui.json')).toMatch(/Core publishes only/)
    })

    it.each(['assets/logo-1a2b.svg', 'assets/index.html', 'assets/data.json'])('refuses %s', (file) => {
        expect(unpublishable(file)).toMatch(/Core publishes only/)
    })

    it.each(['assets/my page.js', 'assets/.hidden.js', '.assets/home.js'])('refuses the name %s', (file) => {
        expect(unpublishable(file)).toMatch(/letters, digits/)
    })
})

describe('fapost-ui.json', () => {
    const ranges = { kit: '^0.1', vue: '^3.5', inertia: '^3.7' }

    it('writes the fields in the documented order, four spaces, a final newline', () => {
        expect(manifestJson({ id: 'hello', ranges, pages: { Home: 'assets/home-x.js' }, components: {}, css: [] })).toBe(
            '{\n    "schema": 1,\n    "solution": "hello",\n    "kit": "^0.1",\n    "vue": "^3.5",\n    "inertia": "^3.7",\n' +
                '    "pages": {\n        "Home": "assets/home-x.js"\n    }\n}\n',
        )
    })

    it('adds components and sorted css only when there are any', () => {
        const manifest = JSON.parse(
            manifestJson({
                id: 'hello',
                ranges,
                pages: {},
                components: { 'Widgets/Stats': 'assets/widgets-stats-x.js' },
                css: ['assets/b.css', 'assets/a.css'],
            }),
        )

        expect(Object.keys(manifest)).toEqual(['schema', 'solution', 'kit', 'vue', 'inertia', 'pages', 'components', 'css'])
        expect(manifest.css).toEqual(['assets/a.css', 'assets/b.css'])
    })
})
