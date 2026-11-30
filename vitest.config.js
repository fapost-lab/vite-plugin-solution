import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        include: ['test/**/*.test.js'],
        environment: 'node',
        // Each build test runs a real Vite build in a temporary project.
        testTimeout: 30_000,
    },
})
