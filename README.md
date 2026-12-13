# Contacts organizer

Sort your Mac Contacts into invite lists (for example "ATX Events Core" and "ATX Events Wide") from one review page, instead of opening cards one by one.

- You pick people on a local web page. One key press per person.
- Your picks become real lists in Contacts, so they show up on your iPhone too.
- Everything stays on your Mac. The page runs on `127.0.0.1`, nothing is uploaded, and the `data/` folder (your contacts) is never committed.
- It only adds people to lists. It never edits a card, never removes anyone from a list, never deletes.

## What you need

- A Mac with your contacts in the Contacts app
- [Node.js](https://nodejs.org) 20 or newer (`node -v` to check)

## Easiest way: let Claude Code drive

Open Claude Code in this folder and paste:

> Read README.md. Help me sort my Mac Contacts into event lists with this tool. First ask me what my lists should be called and what city they are for, and put that in `data/config.json`. Then run the export, start the review page and open it for me. When I say I'm done picking, show me the dry run, and only after I say yes, run the apply and confirm the list counts in Contacts match my picks.

## By hand

```sh
git clone https://github.com/smallgiraffe0110/contacts-organizer.git
cd contacts-organizer

npm run export        # reads Contacts into data/ (read-only)
npm run review        # then open http://127.0.0.1:4455
```

The first run makes macOS ask "Terminal wants to access your contacts". Say OK, otherwise it can't read them.

On the page:

- `↑` `↓` move, `1` first list, `2` second list, `0` none. Each key jumps to the next person.
- Search box and filters at the top. Picks save as you go, so you can close the tab and come back.
- "Possible duplicates" shows cards that look like the same person. It is a list for you to look at; the tool does not merge.

When your picks are right:

```sh
npm run apply:check   # shows what would be added, changes nothing
npm run apply         # backs up Contacts, then creates the lists and adds people
```

`npm run apply` is safe to run again later. It reuses the lists and only adds people who are not in them yet. To take someone off a list, do it in Contacts.

## Change the list names or city

Copy `config.json` to `data/config.json` and edit the copy (the copy is private and wins over the original).

```json
{
  "title": "ATX Events",
  "intro": "Pick who gets invited to Austin events.",
  "tiers": [
    { "key": "core", "label": "Core", "list": "ATX Events Core", "hint": "every event" },
    { "key": "wide", "label": "Wide", "list": "ATX Events Wide", "hint": "bigger events only" }
  ],
  "homeCity": { "name": "Austin", "areaCodes": ["512", "737"], "words": ["austin", "atx"] },
  "noteLists": []
}
```

- `tiers`: one entry per list, up to 9. `list` is the name the list gets in Contacts. `label` is the button text. One person can be on one of these lists.
- `homeCity`: used only to flag people who look local (area code, or the city named in a card's note or address). Leave it out if you don't want that.
- Run `npm run export` again after changing it.

## Backups and undo

`npm run apply` first saves every card to `data/backups/<date>/all-contacts.vcf`. To undo the lists themselves, delete the lists in Contacts (deleting a list does not delete the people in it).

## If something goes wrong

| What you see | What to do |
|---|---|
| `No data yet. Run: npm run export` | Run `npm run export` first. |
| Export prints an error about permission or `-1743` | System Settings > Privacy & Security > Contacts (and Automation): allow your terminal app, then run it again. |
| Page says "Not saved" | The review server stopped. Run `npm run review` again; your earlier picks are still saved. |
| Export is slow | Normal for a few seconds per field on a big address book. Contacts may open in the background. |

## What is in here

| File | Does |
|---|---|
| `scripts/export-contacts.sh` | Reads Contacts into `data/contacts/` |
| `scripts/build.mjs` | Builds `data/review.json` for the page |
| `scripts/serve.mjs` + `review/index.html` | The local review page |
| `scripts/backup.sh` | Backup of all cards |
| `scripts/apply-lists.js` | Creates the lists and adds your picks |
