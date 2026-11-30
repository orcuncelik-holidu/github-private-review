import {el} from './dom.js';

// The floating panel on a pull request's full diff: the overall note, the export
// and Clear. It starts collapsed so it does not cover the diff.
export function mountPanel({note, onNote, onCopy, onClear}) {
  const toggle = el('button', {type: 'button', className: 'btn btn-sm gpr-panel-toggle'});
  const box = el('textarea', {rows: 3, value: note, placeholder: 'Overall note for this pull request'});
  const copy = el('button', {type: 'button', className: 'btn btn-sm btn-primary'});
  const clear = el('button', {type: 'button', className: 'btn btn-sm', textContent: 'Clear'});
  const body = el('div', {className: 'gpr-panel-body', hidden: true}, box, el('div', {className: 'gpr-panel-actions'}, copy, clear));
  const element = el('div', {className: 'gpr-panel'}, body, toggle);
  let count = 0;
  const label = () => {
    toggle.textContent = `Private review (${count})`;
    copy.textContent = `Copy comments (${count})`;
  };

  toggle.onclick = () => {
    body.hidden = !body.hidden;
    if (!body.hidden) box.focus();
  };
  box.oninput = () => onNote(box.value.trim());
  copy.onclick = async () => {
    try {
      copy.textContent = `Copied ${await onCopy()} comments`;
    } catch (error) {
      copy.textContent = `Clipboard blocked (${error.name})`;
    }
    setTimeout(label, 2000);
  };
  clear.onclick = async () => {
    if (!confirm(`Delete ${count} private comments and the overall note on this pull request?`)) return;
    await onClear();
    box.value = '';
  };

  label();
  document.body.append(element);
  return {
    element,
    setCount(value) {
      count = value;
      label();
    },
  };
}
