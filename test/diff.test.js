import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {anchorAt, commentKey, pullRequestPage, rowOf} from '../src/diff.js';

const FILE = 'diff-33ef32bf6c23acb95f5902d7097b7a1d5128ca061167ec0716715b0b9eeaa5f6';
const fixture = view => new JSDOM(readFileSync(new URL(`fixtures/classic-${view}.html`, import.meta.url), 'utf8')).window.document;
const cell = (doc, suffix) => doc.getElementById(FILE + suffix);

const REMOVED = {path: 'go.mod', line: 34, removed: true, code: '\tgithub.com/gorilla/websocket v1.5.3'};
const ADDED = {path: 'go.mod', line: 34, removed: false, code: '\tgithub.com/gorilla/websocket v1.5.4-0.20240701034025-d67f41855da4'};
const CONTEXT = {path: 'go.mod', line: 33, removed: false, code: '\tgithub.com/google/uuid v1.6.0'};

for (const view of ['unified', 'split']) {
  test(`${view}: a removed line keeps its old line number`, () => {
    assert.deepEqual(anchorAt(cell(fixture(view), 'L34')), REMOVED);
  });

  test(`${view}: an added line uses its new line number`, () => {
    assert.deepEqual(anchorAt(cell(fixture(view), 'R34')), ADDED);
  });

  test(`${view}: an unchanged line uses its new line number from either gutter`, () => {
    const doc = fixture(view);
    assert.deepEqual(anchorAt(cell(doc, 'L33')), CONTEXT);
    assert.deepEqual(anchorAt(cell(doc, 'R33')), CONTEXT);
  });

  test(`${view}: the old gutter of an unchanged line still gives the new line number when they differ`, () => {
    const doc = fixture(view);
    Object.assign(cell(doc, 'R33'), {id: FILE + 'R40'}).dataset.lineNumber = '40';
    assert.deepEqual(anchorAt(cell(doc, 'L33')), {...CONTEXT, line: 40});
  });

  test(`${view}: an anchor finds the row it was taken from`, () => {
    const doc = fixture(view);
    for (const suffix of ['L34', 'R34', 'R33']) {
      const row = cell(doc, suffix).closest('tr');
      assert.equal(rowOf(doc, anchorAt(cell(doc, suffix))), row);
    }
  });
}

test('elements other than line-number cells give no anchor', () => {
  const doc = fixture('unified');
  assert.equal(anchorAt(doc.querySelector('td.blob-code')), null);
  assert.equal(anchorAt(doc.querySelector('td.blob-num-expandable')), null);
  assert.equal(anchorAt(doc.querySelector('td.empty-cell')), null);
});

test('an anchor for a line or file that is not on the page finds no row', () => {
  const doc = fixture('unified');
  assert.equal(rowOf(doc, {...CONTEXT, line: 900}), null);
  assert.equal(rowOf(doc, {...CONTEXT, path: 'go.sum'}), null);
});

test('removed and new lines with the same number have different keys', () => {
  assert.equal(commentKey(REMOVED), 'go.mod:old:34');
  assert.equal(commentKey(ADDED), 'go.mod:new:34');
});

test('pullRequestPage tells the full diff from commit ranges and other tabs', () => {
  const page = path => pullRequestPage('https://github.com' + path);
  assert.deepEqual(page('/Holidu/Repo/pull/12/files'), {key: 'holidu/repo#12', view: 'full'});
  assert.deepEqual(page('/Holidu/Repo/pull/12/files/?diff=split'), {key: 'holidu/repo#12', view: 'full'});
  assert.deepEqual(page('/holidu/repo/pull/12/files/abc123..def456'), {key: 'holidu/repo#12', view: 'range'});
  assert.deepEqual(page('/holidu/repo/pull/12/commits/abc123'), {key: 'holidu/repo#12', view: 'range'});
  assert.deepEqual(page('/holidu/repo/pull/12'), {key: 'holidu/repo#12', view: null});
  assert.deepEqual(page('/holidu/repo/pull/12/commits'), {key: 'holidu/repo#12', view: null});
  assert.equal(page('/holidu/repo/issues/12'), null);
});
