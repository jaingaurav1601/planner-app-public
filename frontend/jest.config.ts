import type { Config } from 'jest'

const config: Config = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', {
      tsconfig: { jsx: 'react-jsx' },
    }],
  },
  moduleNameMapper: {
    '^@/components/reactbits/CountUp$': '<rootDir>/src/components/reactbits/__mocks__/CountUp.tsx',
    '^@/components/reactbits/GlareHover$': '<rootDir>/src/components/reactbits/__mocks__/GlareHover.tsx',
    '^@/components/reactbits/FadeContent$': '<rootDir>/src/components/reactbits/__mocks__/FadeContent.tsx',
    '^@/components/reactbits/ShinyText$': '<rootDir>/src/components/reactbits/__mocks__/ShinyText.tsx',
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
  },
  testMatch: ['**/__tests__/**/*.test.tsx', '**/__tests__/**/*.test.ts'],
}

export default config
