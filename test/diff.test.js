import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {anchorAt, commentKey, pullRequestPage, rowOf} from '../src/diff.js';

const PATH = 'src/main/kotlin/example/Greeting.kt';
const fixture = view => new JSDOM(readFileSync(new URL(`fixtures/new-${view}.html`, import.meta.url), 'utf8')).window.document;
const numberCell = (doc, side, line) => doc.querySelector(`td[data-diff-cell="line-number"][data-diff-side="${side}"][data-line-number="${line}"]`);

const REMOVED = {path: PATH, line: 10, removed: true, code: 'code L10'};
const ADDED = {path: PATH, line: 10, removed: false, code: 'code R10'};
// An unchanged line that is line 17 in the old file and line 18 in the new one.
const UNCHANGED = {path: PATH, line: 18, removed: false, code: 'code R18'};

for (const view of ['unified', 'split']) {
  test(`${view}: a removed line keeps its old line number`, () => {
    assert.deepEqual(anchorAt(numberCell(fixture(view), 'left', 10)), REMOVED);
  });

  test(`${view}: an added line uses its new line number`, () => {
    assert.deepEqual(anchorAt(numberCell(fixture(view), 'right', 10)), ADDED);
  });

  test(`${view}: an unchanged line uses its new line number from either gutter`, () => {
    const doc = fixture(view);
    assert.deepEqual(anchorAt(numberCell(doc, 'left', 17)), UNCHANGED);
    assert.deepEqual(anchorAt(numberCell(doc, 'right', 18)), UNCHANGED);
  });

  test(`${view}: an anchor finds the row it was taken from`, () => {
    const doc = fixture(view);
    for (const [side, line] of [['left', 10], ['right', 10], ['left', 17]]) {
      const cell = numberCell(doc, side, line);
      assert.equal(rowOf(doc, anchorAt(cell)), cell.closest('tr'));
    }
  });

  test(`${view}: GitHub's "+" add-comment button gives the anchor of its line`, () => {
    const doc = fixture(view);
    const codeCell = numberCell(doc, 'right', 10).closest('tr').querySelector('td[data-diff-cell="text"][data-diff-side="right"]');
    const button = codeCell.appendChild(doc.createElement('button'));
    button.dataset.addCommentButton = 'true';
    assert.deepEqual(anchorAt(button), ADDED);
  });

  test(`${view}: elements other than line-number cells give no anchor`, () => {
    const doc = fixture(view);
    assert.equal(anchorAt(doc.querySelector('td[data-diff-cell="text"]')), null);
    assert.equal(anchorAt(doc.querySelector('td[data-diff-cell="hunk"]')), null);
    assert.equal(anchorAt(doc.querySelector('td[data-diff-cell="empty"]')), null);
  });
}

test('an anchor for a line or file that is not on the page finds no row', () => {
  const doc = fixture('unified');
  assert.equal(rowOf(doc, {...UNCHANGED, line: 900}), null);
  assert.equal(rowOf(doc, {...UNCHANGED, path: 'src/Other.kt'}), null);
});

test('removed and new lines with the same number have different keys', () => {
  assert.equal(commentKey(REMOVED), PATH + ':old:10');
  assert.equal(commentKey(ADDED), PATH + ':new:10');
});

test('pullRequestPage tells the full diff from commit ranges and other tabs', () => {
  const page = path => pullRequestPage('https://github.com' + path);
  const full = {key: 'octo/repo#12', view: 'full'};
  const range = {key: 'octo/repo#12', view: 'range'};
  assert.deepEqual(page('/Octo/Repo/pull/12/changes'), full);
  assert.deepEqual(page('/octo/repo/pull/12/changes#diff-abc'), full);
  assert.deepEqual(page('/octo/repo/pull/12/files'), full);
  assert.deepEqual(page('/octo/repo/pull/12/changes/1e27d79'), range);
  assert.deepEqual(page('/octo/repo/pull/12/changes/1e27d799..e1aba6f'), range);
  assert.deepEqual(page('/octo/repo/pull/12/commits/1e27d79'), range);
  assert.deepEqual(page('/octo/repo/pull/12'), {key: 'octo/repo#12', view: null});
  assert.deepEqual(page('/octo/repo/pull/12/commits'), {key: 'octo/repo#12', view: null});
  assert.equal(page('/octo/repo/issues/12'), null);
});
