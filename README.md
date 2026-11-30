# GitHub Private Review

A Chrome extension for private review notes on GitHub pull requests. The notes stay in your browser and are never posted to GitHub.

It works on GitHub's new "Files changed" view (`/pull/<n>/changes`). Terms are in [GLOSSARY.md](GLOSSARY.md). For why it adds to GitHub's page and which markup it relies on, see [docs/adr](docs/adr).

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. After you pull changes, click the reload icon on the extension's card, then reload the GitHub tab.

## Use

- **Alt+click** (Option+click on a Mac) a line number to write a private comment below that line. Click **Save** or press **Cmd+Enter** to keep it; **Cancel** drops unsaved text. A saved comment has **Edit** and **Remove**.
- Comments only work on the full diff. When you choose a commit or a commit range, the page says that private comments are off.

## Test

```sh
npm install
npm test
```
