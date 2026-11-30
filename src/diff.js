// Everything this extension knows about GitHub's classic "Files changed" markup
// lives in this module. See docs/adr/0001-inject-into-classic-diff-view.md.

const PULL_PATH = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/(files|commits)(\/[^?#]*)?)?/;
const CELL_ID = /([LR])(\d+)$/;

// Returns {key, view} for a pull request page: view is "full" on the full diff,
// "range" on a commit or commit-range diff, and null on other pull request tabs.
export function pullRequestPage(url) {
  const match = PULL_PATH.exec(new URL(url).pathname);
  if (!match) return null;
  const [, owner, repo, number, tab, rest] = match;
  const key = `${owner.toLowerCase()}/${repo.toLowerCase()}#${number}`;
  if (tab === 'files' && (!rest || rest === '/')) return {key, view: 'full'};
  if (tab && rest && rest !== '/') return {key, view: 'range'};
  return {key, view: null};
}

// Returns the anchor of the line whose line-number cell was clicked, or null when
// the element is not a line-number cell. A removed line uses its old line number;
// every other line uses its new one, whichever gutter was clicked.
export function anchorAt(element) {
  const cell = element.closest('td.blob-num[data-line-number]');
  const id = cell && CELL_ID.exec(cell.id);
  const file = cell?.closest('.file[data-tagsearch-path]');
  if (!id || !file) return null;
  const row = cell.closest('tr');
  const removed = cell.classList.contains('blob-num-deletion');
  const lineCell = removed || id[1] === 'R' ? cell : [...row.querySelectorAll('td.blob-num[data-line-number]')].find(c => CELL_ID.exec(c.id)?.[1] === 'R');
  if (!lineCell) return null;
  const codeCells = row.querySelectorAll('td.blob-code');
  const codeCell = codeCells.length === 2 && !removed ? codeCells[1] : codeCells[0];
  return {
    path: file.dataset.tagsearchPath,
    line: Number(lineCell.dataset.lineNumber),
    removed,
    code: codeCell?.querySelector('.blob-code-inner')?.textContent ?? '',
  };
}

export function commentKey(anchor) {
  return anchor.path + (anchor.removed ? ':old:' : ':new:') + anchor.line;
}

// Returns the table row that shows the anchor's line, or null when it is not on
// the page (collapsed context, a file not loaded yet, or a line no longer in the diff).
export function rowOf(document, anchor) {
  const file = [...document.querySelectorAll('.file[data-tagsearch-path]')].find(f => f.dataset.tagsearchPath === anchor.path);
  if (!file) return null;
  const cell = file.ownerDocument.getElementById(file.id + (anchor.removed ? 'L' : 'R') + anchor.line);
  return cell?.closest('tr') ?? null;
}
