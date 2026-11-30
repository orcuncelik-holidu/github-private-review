import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync, mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readLevelDb, snappyDecompress} from '../tools/leveldb.js';
import {exports} from '../tools/read-comments.mjs';

// Real chrome.storage.local of this extension, written by Chrome for Testing on the
// example fixture page: three comments and a note saved, one comment removed, then
// 4 MB of filler written and removed so LevelDB flushed everything so far into a
// snappy-compressed table (000005.ldb), then one more comment saved (000004.log).
const STORAGE = new URL('fixtures/chrome-storage/', import.meta.url).pathname;

function storageWith(...files) {
  const dir = mkdtempSync(join(tmpdir(), 'storage-'));
  for (const file of files) copyFileSync(join(STORAGE, file), join(dir, file));
  return dir;
}

test('the newest write of each key wins across the table and the log, and deletes apply', () => {
  const values = readLevelDb(STORAGE);
  assert.deepEqual([...values.keys()], ['review:octo/example#1']);
  const review = JSON.parse(values.get('review:octo/example#1'));
  assert.deepEqual(Object.values(review.comments).map(c => c.text).sort(),
    ['Removed line comment.', 'Unchanged line comment.', 'Written after compaction.']);
  assert.equal(review.note, 'Overall note.');
});

test('the compacted table alone holds the older review and the filler', () => {
  const values = readLevelDb(storageWith('000005.ldb'));
  assert.equal(JSON.parse(values.get('filler0')).length, 512 * 1024 + 1); // Chrome stores values as JSON
  const review = JSON.parse(values.get('review:octo/example#1'));
  assert.deepEqual(Object.values(review.comments).map(c => c.text).sort(), ['Removed line comment.', 'Unchanged line comment.']);
});

test('snappy literals and overlapping copies decompress', () => {
  // "ab" as a literal, then a copy of length 6 at offset 2: "abababab".
  assert.equal(snappyDecompress(Buffer.from([8, 0x04, 0x61, 0x62, 0x09, 0x02])).toString(), 'abababab');
});

test('exports prints the saved review as the "Copy comments" Markdown', () => {
  const [text] = exports(STORAGE, 'https://github.com/octo/example/pull/1/changes');
  assert.equal(text, readFileSync(new URL('fixtures/export-from-storage.md', import.meta.url), 'utf8'));
  assert.deepEqual(exports(STORAGE, 'https://github.com/octo/example/pull/2'), []);
  assert.throws(() => exports(STORAGE, 'https://github.com/octo/example/issues/1'), /Not a pull request URL/);
});
