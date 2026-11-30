# Add the UI to GitHub's own diff view

The extension adds private comments to GitHub's own "Files changed" view (`/pull/<n>/changes`), the new React view. It does not open a review tab of its own, because the reviewer wants to keep GitHub's diff, file tree and "Viewed" checkboxes. The cost is that the extension depends on GitHub's markup, which can change without notice. To limit this, `src/diff.js` reads only data attributes (`data-diff-cell`, `data-diff-side`, `data-line-anchor`, `data-diff-type`, `role="region"`) and never the generated class names. When the markup changes, fix `src/diff.js` and its fixtures. Do not move the UI to a separate tab.

## Considered Options

- **A review tab owned by the extension**: get `/pull/<n>.diff` with the browser session and render it with the pr-walkthrough viewer. This is stable and shares the viewer with the skill, but the reviewer leaves GitHub's UI. Rejected for that reason.
- **GitHub's classic diff view**: the first version supported only this view, on the wrong assumption that the reviewer used it. Dropped, because the reviewer uses the new view and GitHub is replacing the classic one.
