// Jest setup file
import { jest } from '@jest/globals';

// Mock console methods to avoid cluttering test output
global.console = {
  ...console,
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Increase timeout for async operations
jest.setTimeout(10000);

// Mock fs-extra to avoid file system operations in tests
jest.mock('fs-extra', () => ({
  pathExists: jest.fn(),
  readdir: jest.fn(),
  readJson: jest.fn(),
  writeJson: jest.fn(),
  stat: jest.fn(),
}));

// Mock chalk to avoid color codes in test output
jest.mock('chalk', () => ({
  blue: jest.fn((text) => text),
  green: jest.fn((text) => text),
  red: jest.fn((text) => text),
  yellow: jest.fn((text) => text),
  cyan: jest.fn((text) => text),
  gray: jest.fn((text) => text),
})); 