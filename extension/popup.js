const statusBadge = document.getElementById('status-badge');
const webosUrlInput = document.getElementById('webos-url');
const apiUrlInput = document.getElementById('api-url');
const feedback = document.getElementById('feedback');

function showFeedback(text) {
  if (feedback) feedback.textContent = text;
}

async function refreshStatus() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
  if (!res?.ok) return;
  if (webosUrlInput) webosUrlInput.value = res.cfg.webosUrl;
  if (apiUrlInput) apiUrlInput.value = res.cfg.apiUrl;
  if (statusBadge) {
    statusBadge.textContent = res.apiOnline ? `API Online (${res.pendingCount})` : `Local (${res.pendingCount})`;
    statusBadge.classList.toggle('online', Boolean(res.apiOnline));
  }
}

document.getElementById('btn-save')?.addEventListener('click', async () => {
  await chrome.storage.sync.set({
    webosUrl: webosUrlInput?.value || 'http://localhost:5173',
    apiUrl: apiUrlInput?.value || 'http://127.0.0.1:5050',
  });
  showFeedback('Saved connection settings.');
  await refreshStatus();
});

document.getElementById('btn-tabs')?.addEventListener('click', async () => {
  const res = await chrome.runtime.sendMessage({ type: 'IMPORT_TABS' });
  showFeedback(res?.ok ? `Queued ${res.count} open tabs for WebOS.` : 'Failed to read tabs.');
  await refreshStatus();
});

document.getElementById('btn-downloads')?.addEventListener('click', async () => {
  const res = await chrome.runtime.sendMessage({ type: 'SYNC_DOWNLOADS' });
  showFeedback(res?.ok ? `Synced ${res.count} recent downloads.` : 'Failed to read downloads.');
  await refreshStatus();
});

document.getElementById('btn-open')?.addEventListener('click', async () => {
  const url = webosUrlInput?.value || 'http://localhost:5173';
  await chrome.tabs.create({ url });
});

void refreshStatus();
