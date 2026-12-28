# Loading the WebOS v2.5 Chrome Bridge Extension

The `extension/` folder contains a ready-to-load **Manifest V3** Chrome extension that connects your host browser to WebOS v2.5:

- Auto-queues completed Chrome downloads for WebOS `/home/user/Downloads`.
- Imports open Chrome tabs into a WebOS Workspace.
- Adds right-click context menu actions: **"Send to WebOS ARIA"** and **"Save to WebOS Notes"**.

## Installation (Developer Mode)

1. Open Google Chrome (or Edge / Brave) and navigate to `chrome://extensions`.
2. Toggle **Developer mode** ON in the top-right corner.
3. Click **Load unpacked**.
4. Select the `c:\webos\extension` directory.
5. Click the **WebOS Bridge** toolbar icon to configure your WebOS URL (default `http://localhost:5173`) and Backend API URL (default `http://127.0.0.1:5050`).

## Usage

- **Import Open Tabs:** Click the extension popup -> **Import Open Tabs**.
- **Sync Downloads:** Downloads are automatically captured on completion, or click **Sync Recent Downloads**.
- **Send Selection to ARIA:** Highlight any text or link on a webpage, right-click, and choose **Send to WebOS ARIA**.
