// Everything this extension knows about GitHub's "Files changed" markup lives in
// this module. It reads the new React view through its data attributes only;
// its class names are generated and change between deploys.
// See docs/adr/0001-inject-into-github-diff-view.md.

const PULL_PATH = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/(files|changes|commits)(\/[^?#]*)?)?/;
// A code cell's data-line-anchor: the file's anchor, then L (old) or R (new) and the line number.
const LINE_ANCHOR = /^diff-[0-9a-f]+([LR])(\d+)$/;
const FILE = '[role="region"][id^="diff-"]';
const CODE_CELL = 'td[data-diff-cell="text"][data-line-anchor]';

// Returns {key, view} for a pull request page: view is "full" on the full diff,
// "range" on a commit or commit-range diff, and null on other pull request tabs.
export function pullRequestPage(url) {
  const match = PULL_PATH.exec(new URL(url).pathname);
  if (!match) return null;
  const [, owner, repo, number, tab, rest] = match;
  const key = `${owner.toLowerCase()}/${repo.toLowerCase()}#${number}`;
  const hasRest = Boolean(rest && rest !== '/');
  if ((tab === 'files' || tab === 'changes') && !hasRest) return {key, view: 'full'};
  if (tab && hasRest) return {key, view: 'range'};
  return {key, view: null};
}

function pathOf(file) {
  // The header shows the path between invisible left-to-right marks.
  return file.querySelector('h3 code')?.textContent.replace(/\u200e/g, '').trim() || null;
}

// Returns the anchor of the line whose line-number cell (or GitHub's "+" add-comment
// button, which shows over the gutter on hover) was clicked, or null for any other
// element. A removed line uses its old line number; every other line uses its new
// one, whichever gutter was clicked.
export function anchorAt(element) {
  const cell = element.closest('td[data-diff-cell="line-number"]')
    ?? element.closest('[data-add-comment-button]')?.closest(CODE_CELL);
  const file = cell?.closest(FILE);
  const path = file && pathOf(file);
  if (!path) return null;
  const codeCells = [...cell.closest('tr').querySelectorAll(CODE_CELL)];
  const own = codeCells.find(c => c.dataset.diffSide === cell.dataset.diffSide) ?? codeCells[0];
  const removed = Boolean(own?.querySelector('[data-diff-type="deletion"]'));
  const target = removed ? own : codeCells.find(c => LINE_ANCHOR.exec(c.dataset.lineAnchor)?.[1] === 'R');
  const match = target && LINE_ANCHOR.exec(target.dataset.lineAnchor);
  if (!match) return null;
  return {
    path,
    line: Number(match[2]),
    removed,
    code: target.querySelector('[data-diff-text-inner]')?.textContent ?? '',
  };
}

export function commentKey(anchor) {
  return anchor.path + (anchor.removed ? ':old:' : ':new:') + anchor.line;
}

// Returns the table row that shows the anchor's line, or null when it is not on
// the page (collapsed context, a file not loaded yet, or a line no longer in the diff).
export function rowOf(document, anchor) {
  const file = [...document.querySelectorAll(FILE)].find(f => pathOf(f) === anchor.path);
  const lineAnchor = file && file.id + (anchor.removed ? 'L' : 'R') + anchor.line;
  const cell = lineAnchor && [...file.querySelectorAll(CODE_CELL)].find(c => c.dataset.lineAnchor === lineAnchor);
  return cell?.closest('tr') ?? null;
}
