import type { Plugin } from 'vite'

/** A page or component path, PascalCase segments joined by "/", without the "<id>::" prefix: `Home`, `Board/Index`. */
export type ConsolePath = string

export interface FapostSolutionOptions {
    /** The Solution id; defaults to `extra.fapost.id` of composer.json at the project root. */
    id?: string
    /** Inertia pages, rendered as `<id>::<Path>`: Path => source file relative to the project root. */
    pages?: Record<ConsolePath, string>
    /** Components mounted on Core's screens (actions, widgets, tabs, columns): Path => source file. */
    components?: Record<ConsolePath, string>
    /** Where the bundle and `fapost-ui.json` are written; `dist` by default. */
    outDir?: string
}

export interface UiRanges {
    kit: string
    vue: string
    inertia: string
}

/** The preset: `plugins: [vue(), fapostSolution({ pages: { Home: 'resources/js/pages/Home.vue' } })]`. */
export default function fapostSolution(options?: FapostSolutionOptions): Plugin[]

export const MANIFEST_FILE: 'fapost-ui.json'
export const VUE: 'vue'
export const INERTIA: '@inertiajs/vue3'
export const KIT: '@fapost/ui'
export const SCHEMA: 1
export const ID_PATTERN: RegExp
export const PATH_PATTERN: RegExp
export const FILE_PATTERN: RegExp
export const PUBLISHED_EXTENSIONS: readonly string[]

export class ContractError extends Error {}

export function idFromComposer(root: string): string | undefined
export function entryName(path: ConsolePath): string
export function entriesOf(
    id: unknown,
    pages?: Record<ConsolePath, string>,
    components?: Record<ConsolePath, string>,
): Map<string, { kind: 'pages' | 'components'; path: ConsolePath; file: string }>
export function findInstalled(root: string, name: string, file?: string): string | null
export function rangeOf(version: string): string
export function builtAgainst(root: string, name: string): string
export function kitSubpaths(root: string): string[]
export function sharedSpecifiers(subpaths: readonly string[]): string[]
export function isSharedPackage(specifier: string): boolean
export function unpublishable(fileName: string): string | null
export function manifestJson(manifest: {
    id: string
    ranges: UiRanges
    pages: Record<ConsolePath, string>
    components: Record<ConsolePath, string>
    css: readonly string[]
}): string
