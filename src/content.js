import {anchorAt, commentKey, filePaths, pullRequestPage, pullRequestTitle, rowOf} from './diff.js';
import {el} from './dom.js';
import {exportText} from './export.js';
import {mountPanel} from './panel.js';
import {loadReview, saveReview} from './store.js';

// The review of the pull request on screen. It is loaded once per pull request,
// so every caller edits the same object.
let current = null;
function reviewFor(pullRequestKey) {
  if (current?.key !== pullRequestKey) current = {key: pullRequestKey, review: loadReview(pullRequestKey)};
  return current.review;
}

// Opens a comment row for editing. Rows are created with an editor, so every row has one.
const editors = new WeakMap();

// A comment row shows a saved comment read-only with Edit and Remove, or a box with
// Save and Cancel. Text is stored only on Save (or Cmd+Enter).
function commentRow(pullRequestKey, anchor, savedText) {
  const key = commentKey(anchor);
  const cell = el('td', {colSpan: 4});
  const row = el('tr', {className: 'gpr-comment'}, cell);
  row.dataset.key = key;
  row.dataset.range = anchor.range ?? '';
  let saved = savedText;

  const store = async text => {
    const review = await reviewFor(pullRequestKey);
    if (text) review.comments[key] = {...anchor, text};
    else delete review.comments[key];
    await saveReview(pullRequestKey, review);
    saved = text;
    showCount(review);
  };
  const button = (label, onclick, primary = false) =>
    el('button', {type: 'button', className: primary ? 'btn btn-sm btn-primary' : 'btn btn-sm', textContent: label, onclick});
  const show = (...children) =>
    cell.replaceChildren(el('div', {className: 'gpr-controls'}, el('span', {className: 'gpr-label', textContent: 'Private'}), ...children));

  const view = () => show(
    el('div', {className: 'gpr-text', textContent: saved}),
    button('Edit', edit),
    button('Remove', () => store('').then(() => row.remove())));

  function edit() {
    const box = el('textarea', {rows: 2, value: saved, placeholder: 'Private comment on line ' + anchor.line});
    const save = () => {
      const text = box.value.trim();
      store(text).then(() => text ? view() : row.remove());
    };
    box.onkeydown = event => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      event.stopPropagation();
      save();
    };
    show(box, button('Save', save, true), button('Cancel', () => saved ? view() : row.remove()));
    if (row.isConnected) box.focus();
  }

  editors.set(row, edit);
  if (saved) view();
  else edit();
  return row;
}

function shownKeys() {
  return new Set([...document.querySelectorAll('tr.gpr-comment')].map(row => row.dataset.key));
}

function insertBelow(lineRow, commentRow) {
  commentRow.firstChild.colSpan = lineRow.cells.length;
  lineRow.after(commentRow);
}

// The panel of the pull request on screen, shown on all its diff views.
let panel = null;

function showCount(review) {
  panel?.setCount(Object.keys(review.comments).length);
}

async function syncPanel(page) {
  const wanted = page?.onDiff ? page.key : null;
  if (panel && (panel.key !== wanted || !panel.element.isConnected)) {
    panel.element.remove();
    panel = null;
  }
  if (!wanted || panel) return;
  const review = await reviewFor(page.key);
  // Another sync may have shown the panel, or the page changed, while this one waited.
  if (panel || pullRequestPage(location.href)?.key !== page.key) return;
  panel = mountPanel({
    note: review.note,
    async onNote(note) {
      review.note = note;
      await saveReview(page.key, review);
    },
    async onCopy() {
      const pullRequest = {number: page.number, url: page.url, title: pullRequestTitle(document)};
      await navigator.clipboard.writeText(exportText(pullRequest, review, filePaths(document)));
      return Object.keys(review.comments).length;
    },
    async onClear() {
      review.note = '';
      review.comments = {};
      await saveReview(page.key, review);
      for (const row of document.querySelectorAll('tr.gpr-comment')) row.remove();
      showCount(review);
    },
  });
  panel.key = page.key;
  showCount(review);
}

// Shows every saved comment whose line is on the page. GitHub adds rows late
// (large files, expanded context) and swaps pages without a reload, so this runs
// after every change to the page and only adds what is missing.
async function sync() {
  const page = pullRequestPage(location.href);
  syncPanel(page);
  if (!page?.onDiff) return;
  const review = await reviewFor(page.key);
  if (pullRequestPage(location.href)?.key !== page.key) return;
  // GitHub may keep rows when it swaps between the full diff and a commit range.
  for (const row of document.querySelectorAll('tr.gpr-comment')) {
    if ((row.dataset.range || null) !== page.range) row.remove();
  }
  const shown = shownKeys();
  for (const [key, comment] of Object.entries(review.comments)) {
    if (shown.has(key) || (comment.range ?? null) !== page.range) continue;
    const row = rowOf(document, comment);
    if (row) insertBelow(row, commentRow(page.key, comment, comment.text));
  }
}

// Returns the anchor of an Option+click on a line number of a diff, with the commit
// range of the view, after keeping the event from GitHub, which would otherwise
// select the line or open its own comment form.
function privateClickAnchor(event) {
  if (!event.altKey) return null;
  const page = pullRequestPage(location.href);
  const anchor = page?.onDiff && anchorAt(event.target);
  if (!anchor) return null;
  event.preventDefault();
  event.stopImmediatePropagation();
  return {...anchor, range: page.range};
}

// Listening on window in the capture phase runs before any listener GitHub puts on
// document or on its React root.
for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
  window.addEventListener(type, privateClickAnchor, true);
}

window.addEventListener('click', async event => {
  const anchor = privateClickAnchor(event);
  if (!anchor) return;
  const page = pullRequestPage(location.href);
  const key = commentKey(anchor);
  const saved = (await reviewFor(page.key)).comments[key];
  const row = [...document.querySelectorAll('tr.gpr-comment')].find(r => r.dataset.key === key);
  if (row) {
    if (!row.querySelector('textarea')) editors.get(row)();
    row.querySelector('textarea').focus();
    return;
  }
  const created = commentRow(page.key, saved ?? anchor, saved?.text ?? '');
  insertBelow(event.target.closest('tr'), created);
  if (saved) editors.get(created)();
  created.querySelector('textarea').focus();
}, true);

let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    sync();
  });
}).observe(document.documentElement, {childList: true, subtree: true});
sync();
