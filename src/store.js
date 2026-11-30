// One review per pull request, kept only in this browser.
// A review is {comments: {[commentKey]: {path, line, removed, code, text}}}.

const storageKey = pullRequestKey => 'review:' + pullRequestKey;

export async function loadReview(pullRequestKey) {
  const key = storageKey(pullRequestKey);
  const stored = (await chrome.storage.local.get(key))[key];
  return {comments: {}, ...stored};
}

export async function saveReview(pullRequestKey, review) {
  const key = storageKey(pullRequestKey);
  if (Object.keys(review.comments).length) await chrome.storage.local.set({[key]: review});
  else await chrome.storage.local.remove(key);
}
