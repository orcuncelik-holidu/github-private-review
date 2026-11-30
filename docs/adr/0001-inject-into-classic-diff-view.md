# Add the UI to GitHub's classic diff view

The extension adds private comments to GitHub's own classic "Files changed" view (`/pull/<n>/files`). It does not open a review tab of its own, because the reviewer wants to keep GitHub's diff, file tree and "Viewed" checkboxes. The cost is that the extension depends on GitHub's markup (`blob-num`, `data-line-number`), which can change without notice. When it does, fix the selectors. Do not move the UI to a separate tab.

## Considered Options

- **A review tab owned by the extension**: get `/pull/<n>.diff` with the browser session and render it with the pr-walkthrough viewer. This is stable and shares the viewer with the skill, but the reviewer leaves GitHub's UI. Rejected for that reason.
- **GitHub's new React "Files changed" view**: rejected because the reviewer uses the classic view. Supporting both would double the selectors that break.
