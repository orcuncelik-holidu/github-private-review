# GitHub Private Review

A Chrome extension for private review notes on GitHub pull requests. The notes stay in your browser and are never posted to GitHub.

It works on GitHub's new "Files changed" view (`/pull/<n>/changes`). Terms are in [GLOSSARY.md](GLOSSARY.md). For why it adds to GitHub's page and which markup it relies on, see [docs/adr](docs/adr).

![Option+click a line number to write a private comment](docs/images/writing-a-comment.png)

![Saved comments and the export panel](docs/images/export-panel.png)

**Copy comments** puts this on the clipboard, ready to paste into an AI agent:

````markdown
Review comments on PR 12: Add notes to bookings
https://github.com/octo/example/pull/12

Looks good. Two questions before I approve.

### `src/main/kotlin/example/Booking.kt:10`
```
    val guestName: String?,
```
Why nullable now? Every booking has a guest name.

### `src/main/kotlin/example/Booking.kt:17`
```
    val notes: String? = null,
```
Is `notes` shown to the host, or only to us?
````

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. After you pull changes, click the reload icon on the extension's card, then reload the GitHub tab.

## Use

- **Alt+click** (Option+click on a Mac) a line number to write a private comment below that line. Click **Save** or press **Cmd+Enter** to keep it; **Cancel** drops unsaved text. A saved comment has **Edit** and **Remove**.
- Click **Private review (N)** at the bottom right to open the panel. Write an overall note there (it saves as you type). **Copy comments (N)** copies the note and every saved comment as Markdown, in the pr-walkthrough skill's format, to paste into an AI agent. **Clear** deletes this pull request's comments and note after you confirm.
- Comments also work when you pick a commit or a commit range. Such a comment shows only on that same view, because its line number counts lines of that version, and the export names the commit or range next to it.

## Read comments without pasting

`tools/read-comments.mjs` reads the saved comments straight from Chrome's storage on this Mac (read-only) and prints the same Markdown as **Copy comments**:

```sh
node tools/read-comments.mjs https://github.com/OWNER/REPO/pull/NUMBER   # one pull request
node tools/read-comments.mjs                                           # every pull request with comments
```

It finds the storage through the Chrome profile that has this folder loaded as an unpacked extension, and decodes Chrome's LevelDB files (`tools/leveldb.js`), compacted tables included. The `orcun-private-review` Claude Code skill runs it, so "read my private comments on PR 12" is enough.

## Test

```sh
npm install
npm test
```
