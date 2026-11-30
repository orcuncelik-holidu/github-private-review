# GitHub Private Review

A Chrome extension for private review notes on GitHub pull requests. The notes stay in your browser and are never posted to GitHub.

It works on the classic "Files changed" view (`/pull/<n>/files`), in unified and split mode. Terms are in [GLOSSARY.md](GLOSSARY.md). For why it uses the classic view, see [docs/adr](docs/adr).

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. After you pull changes, click the reload icon on the extension's card, then reload the GitHub tab.

## Use

- **Alt+click** (Option+click on a Mac) a line number to write a private comment below that line. It saves as you type. Click **Remove** to delete it.
- Comments only work on the full diff. When you choose a commit or a commit range, the page says that private comments are off.

## Test

```sh
npm install
npm test
```
