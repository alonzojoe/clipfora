# Post kit panel

## Problem

The clipping agent writes a post kit next to every clip: the platforms, the caption with the brief's tags and disclosure, and a checklist of the brief's requirements. Clipfora never shows it. To post a clip the user opens Finder, finds the `.post.txt`, copies the caption by hand and keeps the checklist in their head. Content Rewards then only takes the clip's link within 30 minutes of posting, and nothing reminds them.

## Solution

When the open clip or export has a post kit, a Post kit panel sits above the clipping prompt.

- It shows the platforms and the length, then the caption with a Copy button.
- The checklist items can be ticked. A tick is saved to the post kit file, so it survives a restart and goes with the clip into its export.
- **I posted it** saves the time in the post kit and starts the submit window: a countdown of the 30 minutes left to submit the link. At 5 minutes left macOS shows a reminder. When the window is over, the panel says so.
- A clip without a post kit shows no panel. When an agent run ends, the panel reads the kit again, since the run may have rewritten it.

## Decisions

- The post kit file stays the only record. A tick rewrites its `- [ ]` to `- [x]`, and posting adds a `Posted:` line with the time. The agent's format is unchanged, so the published skills and the app agree.
- The main process finds the kit from a clip or export id it knows, next to that video, and reads and writes it. The window never gets a path.
- The reminder is a timer in the main process. It is lost when the app quits, and the countdown still shows the right time after a restart, because it is worked out from the saved time.
- A tick names its item by its words, not its place, because the agent may rewrite the kit while it is open and move the items.
- Exporting a clip again copies its fresh kit over the export's kit, but keeps the ticks and posted time the user saved there.
- The reminder looks up the window when it comes, since the window may have been closed and made again since posting.

## Tests

- Reading a kit: the platforms, the length, a caption over several lines, checklist items ticked and not, and the posted time. A file with none of it reads as no kit.
- Ticking an item and posting rewrite only their own line.
- The time left in the submit window, at the start, halfway, at the end and after it.
- The main process reads, ticks and posts a kit by clip id and by export id, and refuses an id it does not know.

## Not in this change

Editing the caption in the app, posting to the platforms, or submitting the link for the user.
