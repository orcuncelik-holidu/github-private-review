# GitHub Private Review

Lets one reviewer write comments on a GitHub pull request that nobody else sees, then copy them as Markdown to give to an AI agent.

## Language

**Private comment**:
A reviewer's note on one line of a pull request's full diff or of a commit range, kept only in the reviewer's browser.
_Avoid_: Draft, pending comment, review comment (these are GitHub's own, visible concepts)

**Overall note**:
One free-text note per pull request about the change as a whole, not tied to a line.
_Avoid_: Summary, PR comment

**Anchor**:
The place a private comment belongs to: file path, side, line number, the code text of that line, and the commit range it was written on, if any.
_Avoid_: Position, location

**Side**:
Whether the commented line is from the old version (a removed line) or the new version (an added or unchanged line).
_Avoid_: Left/right

**Outdated comment**:
A private comment whose anchor's code text no longer matches the line at that position in the current diff.
_Avoid_: Stale, orphaned

**Full diff**:
All changes of a pull request against its base, as opposed to the changes of one commit or a commit range.
_Avoid_: Files changed (that is GitHub's tab name, which also shows commit ranges)

**Commit range**:
The one commit or the span of commits a diff shows instead of the full diff. Its line numbers count lines of that version of each file.
_Avoid_: Commit view, partial diff

**Export**:
The Markdown text of a pull request's overall note and private comments, in the same format as the pr-walkthrough skill's comment export.
_Avoid_: Report, summary
