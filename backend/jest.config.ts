import type { Config } from 'jest'

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js'],
  clearMocks: true,
  testTimeout: 30000,
}

export default config
