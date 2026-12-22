# Plan and design decisions

## Goal

One page where a person can find any recording summary, note or document in seconds, and where Claude can add new ones reliably, whichever model is in use.

## Decisions

| Question | Choice | Why |
|---|---|---|
| How is the page delivered? | Plain files, opened with a double-click | Works on locked-down work machines with no server or installs |
| Where does the index come from? | A script builds it from the files | A hand-edited index drifts, and a model can break the page while editing it |
| What does the model do? | Reads the source, fills in a template, runs one command | Smaller models follow short, fixed steps well |
| How are mistakes caught? | The script checks every item and prints a `FIX:` line | The model gets an exact instruction, not a vague failure |
| What if an item is badly formed? | It still appears, marked as needing attention | One bad file never breaks the hub |
| Folders by topic or by type? | By type. Topics are a line in the file | An item can have several topics but only one folder |
| How is private material protected? | Separate folder and separate data file, both ignored by Git | The public files never contain private titles or text |

## How it fits together

1. Files live in `content/`, `private/`, or folders listed in `hub.local.json`.
2. `node hub.mjs build` reads them, checks them, and writes `assets/hub-data.js`.
3. `index.html` shows that data. It never needs editing.

## Possible next steps

- Reading the text inside Word and PDF files, so search covers it. Today only their title and summary are searched.
- A weekly summary page of new decisions and overdue actions.
