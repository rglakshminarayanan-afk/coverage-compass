import { defineWorkspace } from 'vitest/config'

// Two test layers, run separately in CI:
//   unit       pure logic, Node environment, *.unit.test.js
//   component  React components rendered in jsdom, *.component.test.jsx
export default defineWorkspace([
  {
    extends: './vite.config.js',
    test: {
      name: 'unit',
      environment: 'node',
      include: ['src/**/*.unit.test.{js,jsx}'],
    },
  },
  {
    extends: './vite.config.js',
    test: {
      name: 'component',
      environment: 'jsdom',
      include: ['src/**/*.component.test.{js,jsx}'],
      setupFiles: ['./src/test/setup.js'],
    },
  },
])
