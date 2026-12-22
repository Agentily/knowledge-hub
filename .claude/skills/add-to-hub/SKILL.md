---
name: add-to-hub
description: Add a recording, transcript, meeting summary, note, HTML document, Word file or PDF to the knowledge hub. Use when the user asks to add, import, summarise, save or index something in the hub, or to create a new hub document.
---

# Add an item to the hub

Follow the steps in order. Run every command from the hub's main folder.

## Step 1. Choose the topic

Run `node hub.mjs topics` and pick the closest id. Only if none fits, run `node hub.mjs add-topic "Name"`.

## Step 2. Create the file

Pick one row. Replace the words in capitals. For the date:

- **Recording:** use the day of the meeting. If the source and the user do not give it, ask.
- **Import:** leave out `--date` unless you know it. The script uses the date in the file or its name, or else the day the file was last changed. Do not stop to ask. Tell the user which date was used.
- **New note or document:** leave out `--date`. The script uses today.

| Source | Command |
|---|---|
| A transcript or a video | `node hub.mjs new recording "TITLE" --topic ID --date YYYY-MM-DD --video URL` |
| A summary, note, HTML page, Word file or PDF that is already finished | `node hub.mjs import "PATH" --topic ID` |
| A new note | `node hub.mjs new note "TITLE" --topic ID` |
| A new HTML document | `node hub.mjs new doc "TITLE" --topic ID` |
| A new topic overview | `node hub.mjs new topic "TITLE"` |

- Leave out `--video` if there is no link.
- For a finished recording summary, add `--type recording` to the import command.
- For a private item, add `--private`.
- Keep the title to 3 to 6 words, with no date and no "final" or "v2".

The command prints the path of the file to fill in.

## Step 3. Read the whole source

Read all of it before writing. If it is long, read it in parts until you reach the end. Decisions and actions often come last.

## Step 4. Fill in the file

Open the file from step 2 and replace every `[[fill: ...]]`. Keep the headings exactly as they are, because the hub collects decisions and actions from them.

- **summary:** one or two sentences on one line. Start with the outcome.
- **Key points:** 3 to 10 lines, one fact each. Start with the time if the source has it: `- [00:04:10] The nightly file is 20 hours behind.`
- **Decisions:** only what was agreed, not what was suggested. Write full sentences.
- **Action items:** one line each, in exactly this form:
  `- [ ] Send release notes to support (owner: Release manager, due: 2027-01-14)`
  If the owner or date was not said, leave that part out.
- **Nothing to report in a section:** write `- None recorded`.
- **HTML documents:** copy the blocks in the template and remove the ones you do not need. Do not change the styles.
- **related:** ids from `node hub.mjs list`, if any clearly belong together.

## Step 5. Build and check

Run `node hub.mjs build`. Do what each `FIX:` line says and run it again until it prints `No problems found.`

## Step 6. Tell the user

Give the file path, the number of decisions and actions you recorded, and anything that was unclear in the source. Ask them to refresh `index.html`.
