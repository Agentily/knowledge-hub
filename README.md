# Knowledge hub

One searchable page for your recording summaries, notes and documents. You ask Claude to add things in VS Code. A script keeps the index in order.

- **No installation beyond Node 18.** No packages, no server, no account. Double-click `index.html` to open it.
- **Works offline.** The page loads nothing from the internet.
- **Built for any Claude model.** A script handles names, folders, details and checking. The model reads and writes text, and the checker tells it what to fix.
- **Private items stay private.** Anything in `private/` is left out of Git.

## Start

1. Choose **Use this template** on GitHub, or download the folder. If you will add work material, make your copy a **private** repository.
2. Open the folder in VS Code and open `index.html` in a browser. You will see sample items.
3. Edit `hub.config.json`: the hub's name, its topics and whether it opens dark or light.
4. Start Claude in the folder and ask for something:

   > Add this recording to the hub. Transcript: ~/Downloads/planning.vtt. Date: 2026-12-16. Topic: release management.

The samples disappear when your first item is added. `node hub.mjs remove-samples` deletes them.

## You already have folders full of notes

You do not have to move them. Copy `hub.local.example.json` to `hub.local.json`, list your folders, and run `node hub.mjs build`. They are indexed where they are and treated as private.

To move files in one at a time, with the right name and folder, use `node hub.mjs import "path/to/file"`. The original is not changed.

## What you get

| Page | Shows |
|---|---|
| Index | Everything, with full-text search and filters by type and topic |
| Topics | Each topic, its overview page, items and open actions |
| Decisions | Every decision from every recording, newest first |
| Actions | Every open action with owner and due date |

Times such as `[00:21:30]` in a summary open the video at that moment for YouTube, Vimeo and SharePoint links. For another player, add a line such as `video_time_url: https://example.com/watch?start={seconds}` to the item's details.

## Commands

| Command | Does |
|---|---|
| `node hub.mjs new recording "Title"` | Creates a file from a template. Also `note`, `doc`, `topic` |
| `node hub.mjs import "file"` | Copies in an existing file and names it correctly |
| `node hub.mjs build` | Checks everything and rebuilds the index |
| `node hub.mjs tidy` | Shows badly named files. `--apply` renames them |
| `node hub.mjs export ID` | Makes a single-file copy of an HTML document, with its font inside, to email or share |
| `node hub.mjs help` | Lists the rest |

## File names and folders

`YYYY-MM-DD-short-title.md`, in one folder for each type. Topics go inside the file, not in folder names. See [File names and folders](docs/naming-and-folders.md).

## Appearance

A compact dark design inspired by Linear, with a light version. Set `appearance` in `hub.config.json` to `dark`, `light` or `auto`, or switch at the bottom of the sidebar. To use your own colour, change `--accent` and `--link` at the top of `assets/theme.css`.

This project is not connected with Linear.

## Before you publish a hub

- Private items are kept out of Git, but everything in `content/` is not. Read it before you push.
- To put the hub online, turn on GitHub Pages for the main branch. Pages sites are usually public, even when the repository is private.
- If you removed something by mistake after pushing, it is still in the Git history.

## Licence

MIT. The typeface, Inter, is under the SIL Open Font License in `assets/fonts/OFL.txt`.
