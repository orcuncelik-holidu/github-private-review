#!/usr/bin/env node
// Prints the private comments saved by this extension in Chrome, as the same
// Markdown that "Copy comments" puts on the clipboard. Read-only.
//
//   node tools/read-comments.mjs                       every pull request with comments
//   node tools/read-comments.mjs <pull request URL>    one pull request
//   node tools/read-comments.mjs --storage <dir> ...   read another storage directory
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pullRequestPage} from '../src/diff.js';
import {exportText} from '../src/export.js';
import {readLevelDb} from './leveldb.js';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = join(homedir(), 'Library/Application Support/Google/Chrome');

// Chrome keeps chrome.storage.local in "<profile>/Local Extension Settings/<id>".
// The id of an unpacked extension is found by the folder it was loaded from.
export function findStorage() {
  for (const profile of existsSync(CHROME) ? readdirSync(CHROME) : []) {
    const preferences = join(CHROME, profile, 'Secure Preferences');
    if (!existsSync(preferences)) continue;
    const extensions = JSON.parse(readFileSync(preferences, 'utf8')).extensions?.settings ?? {};
    for (const [id, settings] of Object.entries(extensions)) {
      const storage = join(CHROME, profile, 'Local Extension Settings', id);
      if (settings.path && resolve(settings.path) === REPO && existsSync(storage)) return storage;
    }
  }
  throw new Error(`No Chrome profile has this extension loaded from ${REPO}, or it has saved nothing yet.`);
}

// Returns the export of every saved review, or of the one pull request the URL names.
export function exports(storage, url) {
  const wanted = url && pullRequestPage(url)?.key;
  if (url && !wanted) throw new Error(`Not a pull request URL: ${url}`);
  const texts = [];
  for (const [key, value] of readLevelDb(storage)) {
    const match = /^review:([^/]+)\/([^#]+)#(\d+)$/.exec(key);
    if (!match || (wanted && `${match[1]}/${match[2]}#${match[3]}` !== wanted)) continue;
    const [, owner, repo, number] = match;
    const pullRequest = {number: Number(number), url: `https://github.com/${owner}/${repo}/pull/${number}`, title: ''};
    texts.push(exportText(pullRequest, {note: '', comments: {}, ...JSON.parse(value)}, []));
  }
  return texts;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--storage');
  const storage = at === -1 ? findStorage() : args.splice(at, 2)[1];
  const texts = exports(storage, args[0]);
  if (!texts.length) {
    console.error(args[0] ? `No private comments saved for ${args[0]}.` : 'No private comments saved.');
    process.exit(1);
  }
  process.stdout.write(texts.join('\n---\n\n'));
}
