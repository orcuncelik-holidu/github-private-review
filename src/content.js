import {anchorAt, commentKey, pullRequestPage, rowOf} from './diff.js';
import {loadReview, saveReview} from './store.js';

// The review of the pull request on screen. It is loaded once per pull request,
// so every caller edits the same object.
let current = null;
function reviewFor(pullRequestKey) {
  if (current?.key !== pullRequestKey) current = {key: pullRequestKey, review: loadReview(pullRequestKey)};
  return current.review;
}

function el(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function commentRow(pullRequestKey, anchor, text) {
  const key = commentKey(anchor);
  const box = el('textarea', {rows: 2, value: text, placeholder: 'Private comment on line ' + anchor.line});
  const row = el('tr', {className: 'gpr-comment'});
  row.dataset.key = key;
  const update = async change => {
    const review = await reviewFor(pullRequestKey);
    change(review.comments);
    await saveReview(pullRequestKey, review);
  };
  box.oninput = () => update(comments => {
    const value = box.value.trim();
    if (value) comments[key] = {...anchor, text: value};
    else delete comments[key];
  });
  const remove = el('button', {type: 'button', className: 'btn btn-sm', textContent: 'Remove'});
  remove.onclick = () => update(comments => delete comments[key]).then(() => row.remove());
  row.append(el('td', {colSpan: 4}, el('div', {className: 'gpr-controls'},
    el('span', {className: 'gpr-label', textContent: 'Private'}), box, remove)));
  return row;
}

function shownKeys() {
  return new Set([...document.querySelectorAll('tr.gpr-comment')].map(row => row.dataset.key));
}

function insertBelow(lineRow, commentRow) {
  commentRow.firstChild.colSpan = lineRow.cells.length;
  lineRow.after(commentRow);
}

function showRangeNotice(show) {
  const notice = document.querySelector('.gpr-notice');
  if (show && !notice) document.body.append(el('div', {className: 'gpr-notice', textContent: 'Private comments are off for commit ranges'}));
  if (!show) notice?.remove();
}

// Shows every saved comment whose line is on the page. GitHub adds rows late
// (large files, expanded context) and swaps pages without a reload, so this runs
// after every change to the page and only adds what is missing.
async function sync() {
  const page = pullRequestPage(location.href);
  showRangeNotice(page?.view === 'range');
  if (page?.view !== 'full') return;
  const review = await reviewFor(page.key);
  if (pullRequestPage(location.href)?.key !== page.key) return;
  const shown = shownKeys();
  for (const [key, comment] of Object.entries(review.comments)) {
    if (shown.has(key)) continue;
    const row = rowOf(document, comment);
    if (row) insertBelow(row, commentRow(page.key, comment, comment.text));
  }
}

// Returns the anchor of an Option+click on a line number of the full diff, after
// keeping the event from GitHub, which would otherwise select the line or open
// its own comment form.
function privateClickAnchor(event) {
  if (!event.altKey) return null;
  const anchor = pullRequestPage(location.href)?.view === 'full' && anchorAt(event.target);
  if (!anchor) return null;
  event.preventDefault();
  event.stopImmediatePropagation();
  return anchor;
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
  let row = [...document.querySelectorAll('tr.gpr-comment')].find(r => r.dataset.key === key);
  if (!row) {
    row = commentRow(page.key, saved ?? anchor, saved?.text ?? '');
    insertBelow(event.target.closest('tr'), row);
  }
  row.querySelector('textarea').focus();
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
