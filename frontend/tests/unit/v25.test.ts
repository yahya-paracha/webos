import { describe, expect, it } from 'vitest';
import { useWindowStore } from '@/store/windowStore';
import { useOsStore, validateGeneratedAppHtml } from '@/store/osStore';
import { getMcpTool, WEBOS_MCP_TOOLS } from '@/mcp/webosMcpServer';
import { isLocalMountSupported } from '@/kernel/localMount';
import { isOpfsSupported } from '@/kernel/opfs';

describe('WebOS v2.5 Workspace Profiles', () => {
  it('switches between preset layouts 1/2/3 and saves custom layouts', () => {
    const store = useWindowStore.getState();
    store.switchWorkspaceProfile(1);
    expect(useWindowStore.getState().activeProfile).toBe(1);
    expect(useWindowStore.getState().windows.map((w) => w.appId)).toEqual(['text-editor', 'terminal']);

    store.switchWorkspaceProfile(2);
    expect(useWindowStore.getState().activeProfile).toBe(2);
    expect(useWindowStore.getState().windows.map((w) => w.appId)).toEqual(['browser', 'aria']);

    store.switchWorkspaceProfile(3);
    expect(useWindowStore.getState().activeProfile).toBe(3);
    expect(useWindowStore.getState().windows[0]?.isMaximized).toBe(true);

    store.saveWorkspaceProfile(3);
    expect(useWindowStore.getState().profiles[3].windows.length).toBe(1);
  });
});

describe('ARIA AI App Builder Security & OsStore', () => {
  it('blocks unsafe scripts in AI-generated mini-apps', () => {
    expect(validateGeneratedAppHtml('<script>window.top.location="https://evil.test"</script>').safe).toBe(false);
    expect(validateGeneratedAppHtml('<script>alert(document.cookie)</script>').safe).toBe(false);
    expect(validateGeneratedAppHtml('<script>eval("1+1")</script>').safe).toBe(false);
    expect(validateGeneratedAppHtml('<div>Safe Timer Widget</div>').safe).toBe(true);
  });

  it('installs and uninstalls validated AI-generated apps live in OsStore', () => {
    const res = useOsStore.getState().installGeneratedApp({
      id: 'ai-test-timer',
      name: 'Test Timer',
      description: 'Unit test widget',
      permissions: [],
      html: '<!doctype html><html><body><h2>Timer</h2></body></html>',
    });
    expect(res.ok).toBe(true);
    expect(useOsStore.getState().apps.some((a) => a.id === 'ai-test-timer' && a.source === 'ai-generated')).toBe(true);

    useOsStore.getState().uninstallApp('ai-test-timer');
    expect(useOsStore.getState().apps.some((a) => a.id === 'ai-test-timer')).toBe(false);
  });

  it('gates osstore_scaffold_app and terminal_exec behind user confirmation', () => {
    expect(WEBOS_MCP_TOOLS.length).toBeGreaterThanOrEqual(11);
    expect(getMcpTool('osstore_scaffold_app')?.requiresConfirmation).toBe(true);
    expect(getMcpTool('terminal_exec')?.requiresConfirmation).toBe(true);
  });
});

describe('Hybrid VFS Feature Detection', () => {
  it('returns booleans safely in non-browser/jsdom environments', () => {
    expect(typeof isLocalMountSupported()).toBe('boolean');
    expect(typeof isOpfsSupported()).toBe('boolean');
  });
});
