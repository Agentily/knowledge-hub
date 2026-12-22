# File names and folders

`node hub.mjs new` and `node hub.mjs import` follow these rules for you. `node hub.mjs check` reports files that break them, and `node hub.mjs tidy --apply` renames those files and updates the links to them.

## File names

**`YYYY-MM-DD-short-title.ext`**

| Rule | Do | Avoid |
|---|---|---|
| Start with the date, year first, so files sort in order | `2026-12-16-release-planning.md` | `16-12-26 release planning.md` |
| Lower case, with hyphens between words | `order-sync-design-review` | `Order_Sync Design Review` |
| Say what it is about, in 3 to 6 words | `retry-rules-explained` | `notes`, `meeting2`, `misc` |
| No version words. Git keeps the old versions | `release-checklist` | `release-checklist-final-v2` |
| No names of people, clients or companies in a public hub | `duplicate-accounts-workshop` | `call-with-jane-from-acme` |
| Letters, numbers and hyphens only | `q1-budget-review` | `Q1 budget (review)!` |

Which date to use:

- **Recording:** the day of the meeting, not the day you wrote the summary.
- **Note or document:** the day you first wrote it. Do not change it when you edit.
- **Topic page:** no date in the name, because the page is kept up to date: `integrations.md`.

A regular meeting keeps the same title every time, and the date tells them apart: `2026-12-09-weekly-planning.md`, `2026-12-16-weekly-planning.md`.

The file name is also the item's address in the hub, so avoid renaming by hand. Changing the `title` line inside the file is always safe.

## Folders

One folder for each type. Nothing else at this level.

```
content/
  recordings/    summaries of meetings, calls and videos
  notes/         short written notes, how-tos, things learned
  docs/          finished documents: HTML, Word, PDF, slides, spreadsheets
  topics/        one overview page for each topic
private/         the same four folders. Never sent to GitHub
```

- **Do not make folders for topics, projects or teams.** One item often belongs to several. Put them on the `topic` line instead, separated by commas. The hub groups by topic for you.
- **Split by year only when a folder passes about 200 files:** `content/recordings/2026/`. Links keep working.
- **Images** go in an `images` folder beside the file, in a folder named after it: `content/notes/images/2026-12-05-retry-rules-explained/diagram.png`.
- **Do not store video files or full transcripts here.** Link to the video with the `video` line. The hub holds what was learned, not the raw material.

## Which type is it?

| If it is | Use |
|---|---|
| About one meeting, call or video | recording |
| Something you wrote to remember or explain | note |
| Finished and meant to be sent or presented | doc |
| An overview that links to other items | topic |

## Topics and tags

- **Topics** are few and fixed: aim for 5 to 15, each likely to hold at least five items. They are listed in `hub.config.json`. Use lower case with hyphens for the id: `release-management`.
- **Tags** are free words for searching: `retries`, `testing`. Use up to five.
- Before adding a topic, run `node hub.mjs topics` and see whether one fits already.

## Details at the top of each file

```yaml
---
title: Release planning for January
type: recording
date: 2026-12-16
topic: release-management
tags: [release, testing]
video: https://example.com/recording
duration: 42 min
related: [2026-12-03-order-sync-design-review]
summary: The January release moves to the 20th so testing gets two full weeks.
---
```

`title`, `type`, `date`, `topic` and `summary` are expected. The rest are optional. HTML documents made here hold the same lines in a comment at the top. For Word, PDF and other files they sit in a small file beside the document: `2026-12-09-budget.pdf.meta.md`.
