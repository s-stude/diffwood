// Source: references/reference/javascript/api/namespacemocks.md (Example)
import { beforeEach, afterEach, expect, test } from 'vitest';
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { invoke } from '@tauri-apps/api/core';

afterEach(() => {
  clearMocks();
});

test('greet', async () => {
  mockIPC((cmd, args) => {
    if (cmd === 'greet') {
      return `Hello, ${(args as { name: string }).name}!`;
    }
  });

  await expect(invoke('greet', { name: 'tauri' })).resolves.toBe('Hello, tauri!');
});
