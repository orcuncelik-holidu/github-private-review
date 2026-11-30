// Everything this extension knows about GitHub's "Files changed" markup lives in
// this module. It reads the new React view through its data attributes only;
// its class names are generated and change between deploys.
// See docs/adr/0001-inject-into-github-diff-view.md.

const PULL_PATH = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/(files|changes|commits)(\/[^?#]*)?)?/;
// A code cell's data-line-anchor: the file's anchor, then L (old) or R (new) and the line number.
const LINE_ANCHOR = /^diff-[0-9a-f]+([LR])(\d+)$/;
const FILE = '[role="region"][id^="diff-"]';
const CODE_CELL = 'td[data-diff-cell="text"][data-line-anchor]';

// Returns {key, number, url, onDiff, range} for a pull request page, where url is the
// pull request's own address, onDiff tells whether the page shows a diff, and range is
// the commit ("abc1234") or commit range ("abc1234..def5678") it shows, or null for the
// full diff.
export function pullRequestPage(url) {
  const match = PULL_PATH.exec(new URL(url).pathname);
  if (!match) return null;
  const [, owner, repo, number, tab, rest] = match;
  const pullRequest = {
    key: `${owner.toLowerCase()}/${repo.toLowerCase()}#${number}`,
    number: Number(number),
    url: `https://github.com/${owner}/${repo}/pull/${number}`,
  };
  const range = rest?.replace(/^\/|\/$/g, '') || null;
  const onDiff = tab === 'files' || tab === 'changes' || (tab === 'commits' && Boolean(range));
  return {...pullRequest, onDiff, range: onDiff ? range : null};
}

export function pullRequestTitle(document) {
  return document.querySelector('h1 [data-component="Text"]')?.textContent.trim() ?? '';
}

// The paths of the files on the page, in page order.
export function filePaths(document) {
  return [...document.querySelectorAll(FILE)].map(pathOf).filter(Boolean);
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

// A comment belongs to the view it was written on: line numbers on a commit-range
// view count lines of that commit's version of the file.
export function commentKey(anchor) {
  return (anchor.range ? anchor.range + ' ' : '') + anchor.path + (anchor.removed ? ':old:' : ':new:') + anchor.line;
}

// Returns the table row that shows the anchor's line, or null when it is not on
// the page (collapsed context, a file not loaded yet, or a line no longer in the diff).
export function rowOf(document, anchor) {
  const file = [...document.querySelectorAll(FILE)].find(f => pathOf(f) === anchor.path);
  const lineAnchor = file && file.id + (anchor.removed ? 'L' : 'R') + anchor.line;
  const cell = lineAnchor && [...file.querySelectorAll(CODE_CELL)].find(c => c.dataset.lineAnchor === lineAnchor);
  return cell?.closest('tr') ?? null;
}
