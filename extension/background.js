const DEFAULT_WEBOS_URL = 'http://localhost:5173';
const DEFAULT_API_URL = 'http://127.0.0.1:5050';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'webos-send-aria',
    title: 'Send to WebOS ARIA',
    contexts: ['selection', 'page', 'link'],
  });
  chrome.contextMenus.create({
    id: 'webos-save-note',
    title: 'Save to WebOS Notes',
    contexts: ['selection'],
  });
});

async function getConfig() {
  const data = await chrome.storage.sync.get({
    webosUrl: DEFAULT_WEBOS_URL,
    apiUrl: DEFAULT_API_URL,
  });
  return data;
}

async function queueSyncItem(item) {
  const { pendingSync = [] } = await chrome.storage.local.get('pendingSync');
  const next = [{ ...item, ts: new Date().toISOString() }, ...pendingSync].slice(0, 50);
  await chrome.storage.local.set({ pendingSync: next });
}

chrome.downloads.onChanged.addListener(async (delta) => {
  if (!delta.state || delta.state.current !== 'complete') return;
  const [download] = await chrome.downloads.search({ id: delta.id });
  if (!download) return;
  await queueSyncItem({
    kind: 'download',
    filename: download.filename,
    url: download.finalUrl || download.url,
    bytes: download.totalBytes,
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const cfg = await getConfig();
  const text = info.selectionText || info.linkUrl || tab?.url || '';
  if (info.menuItemId === 'webos-send-aria') {
    await queueSyncItem({ kind: 'aria_prompt', text, sourceUrl: tab?.url || '' });
    const target = `${cfg.webosUrl}/?ariaPrompt=${encodeURIComponent(text.slice(0, 300))}`;
    await chrome.tabs.create({ url: target });
  } else if (info.menuItemId === 'webos-save-note') {
    await queueSyncItem({ kind: 'note', text, title: tab?.title || 'Chrome Clip' });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message?.type === 'IMPORT_TABS') {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      const payload = tabs.map((t) => ({ title: t.title || '', url: t.url || '' })).filter((t) => t.url);
      await queueSyncItem({ kind: 'workspace_tabs', tabs: payload });
      sendResponse({ ok: true, count: payload.length });
    } else if (message?.type === 'SYNC_DOWNLOADS') {
      const downloads = await chrome.downloads.search({ limit: 10, orderBy: ['-startTime'] });
      const list = downloads.map((d) => ({ filename: d.filename, url: d.url, bytes: d.totalBytes }));
      await queueSyncItem({ kind: 'downloads_batch', downloads: list });
      sendResponse({ ok: true, count: list.length });
    } else if (message?.type === 'GET_STATUS') {
      const cfg = await getConfig();
      const { pendingSync = [] } = await chrome.storage.local.get('pendingSync');
      let apiOnline = false;
      try {
        const res = await fetch(`${cfg.apiUrl}/api/health`);
        apiOnline = res.ok;
      } catch {
        apiOnline = false;
      }
      sendResponse({ ok: true, apiOnline, pendingCount: pendingSync.length, cfg });
    }
  })();
  return true;
});
