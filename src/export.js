// The export: a pull request's overall note and private comments as Markdown, in the
// format of the pr-walkthrough skill's "Copy comments" (template.html, commentsText),
// so both tools give an agent the same input. The one addition: a comment written on
// a commit or commit-range view names it, because its line number counts lines of
// that version. Full-diff comments come first, then each range; within each, comments
// follow the order of the files on the page, then line numbers; files no longer on the
// page come last.
export function exportText(pullRequest, review, filePaths) {
  const rank = path => {
    const index = filePaths.indexOf(path);
    return index === -1 ? filePaths.length : index;
  };
  const comments = Object.values(review.comments).sort((a, b) =>
    (a.range ?? '').localeCompare(b.range ?? '') || rank(a.path) - rank(b.path) || a.path.localeCompare(b.path) || a.line - b.line);
  const version = range => !range ? '' : range.includes('..') ? ` (commits ${range})` : ` (commit ${range})`;
  return [
    'Review comments on PR ' + pullRequest.number + (pullRequest.title ? ': ' + pullRequest.title : ''),
    pullRequest.url,
    '',
    ...(review.note ? [review.note, ''] : []),
    ...comments.map(c => '### `' + c.path + ':' + c.line + '`' + version(c.range) + (c.removed ? ' (removed line, old line number)' : '')
      + '\n```\n' + c.code + '\n```\n' + c.text + '\n'),
  ].join('\n');
}
