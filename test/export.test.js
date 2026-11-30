import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exportText} from '../src/export.js';

const golden = name => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const pullRequest = {number: 12, url: 'https://github.com/octo/repo/pull/12', title: 'Add a greeting endpoint'};
const comments = {
  'src/B.kt:new:3': {path: 'src/B.kt', line: 3, removed: false, code: '    val id: String?', text: 'Why nullable?'},
  'src/Gone.kt:new:1': {path: 'src/Gone.kt', line: 1, removed: false, code: 'package gone', text: 'File no longer on the page.'},
  'src/A.kt:new:20': {path: 'src/A.kt', line: 20, removed: false, code: '}', text: 'Second in A.'},
  'src/A.kt:old:7': {path: 'src/A.kt', line: 7, removed: true, code: '    val id: String', text: 'Line one.\nLine two.'},
};

test('the export matches the pr-walkthrough format, with the note first and comments in page order', () => {
  const text = exportText(pullRequest, {note: 'Looks good apart from the ids.', comments}, ['src/A.kt', 'src/B.kt']);
  assert.equal(text, golden('export.md'));
});

test('comments written on a commit or commit range name it and come after the full diff', () => {
  const ranged = {
    ...comments,
    'e1aba6f src/A.kt:new:5': {path: 'src/A.kt', line: 5, removed: false, range: 'e1aba6f', code: 'fun a()', text: 'In one commit.'},
    '1e27d79..e1aba6f src/B.kt:old:2': {path: 'src/B.kt', line: 2, removed: true, range: '1e27d79..e1aba6f', code: 'import b', text: 'In a range.'},
  };
  const text = exportText(pullRequest, {note: '', comments: ranged}, ['src/A.kt', 'src/B.kt']);
  assert.equal(text, golden('export-ranges.md'));
});

test('without a note or a title the export leaves both out', () => {
  const text = exportText({...pullRequest, title: ''}, {note: '', comments: {'src/B.kt:new:3': comments['src/B.kt:new:3']}}, ['src/B.kt']);
  assert.equal(text, golden('export-minimal.md'));
});
