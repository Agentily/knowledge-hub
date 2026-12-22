# Knowledge hub: instructions for Claude

This folder is a searchable index of recordings, notes and documents. A script does the mechanical work. Your job is to read the source and write clear, correct text.

## Always

1. Create files only with `node hub.mjs new` or `node hub.mjs import`. They set the name, folder and details.
2. After any change, run `node hub.mjs build`. Follow each `FIX:` line it prints, then run it again, until it says `No problems found.`
3. Write only what the source says. If it does not say, write "Not stated" or "None recorded". Never guess an owner, a date or a decision.

## Never

- Never edit `index.html`, `hub.mjs`, or anything in `assets/` to add content.
- Never write `assets/hub-data.js` by hand. The build creates it.
- Never delete or rename the user's files unless they ask. For names, use `node hub.mjs tidy`.
- Never commit or push unless the user asks.

## Which steps to follow

| The user wants to | Do this |
|---|---|
| Add a recording, transcript, note, file or document | Follow `.claude/skills/add-to-hub/SKILL.md` |
| Index a whole folder without moving it | Copy `hub.local.example.json` to `hub.local.json`, list the folder there, then build |
| Close an action | Change its `- [ ]` to `- [x]` in the source file, then build |
| Find something | `node hub.mjs list`, then search in `content/` and `private/` |
| Email or share an HTML document | `node hub.mjs export ID`, then give the user the file path it prints |
| Fix names or folders | Follow `docs/naming-and-folders.md` |
| Change the hub's name, topics or appearance | Edit `hub.config.json`, then build. Appearance: dark, light or auto |

## Private material

Add `--private` when the user says the item is private or the source is marked confidential. If the source names real people, clients or companies and you do not know whether this hub is shared, ask once before creating the file. Private items stay in `private/`, which is never sent to GitHub.
