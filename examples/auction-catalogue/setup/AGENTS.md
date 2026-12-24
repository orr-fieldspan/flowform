# Marrowby catalogue

Made-up example.

Monthly sale, about 250 lots. `run.py` sends each lot to Gemini and writes what comes back into the sale sheet.

## What goes in
- `photos/<lot>.jpg` from Des.
- Column "note" in the sale sheet, from Ines.

## What runs, in this order
1. `agents/describe-photo.md`: sees the photo only.
2. `agents/write-entry.md`: sees the description and the note. Not the photo.
3. `agents/translate.md`: sees the English entry only.

All three use the same Gemini model. `run.py` itself only moves things about.

## After
Ines reads each entry, types the estimate, and either marks it OK or types what is wrong in "comment".
Gwen ticks "redo" on the wrong ones. That night `run.py` runs write-entry and translate again for those lots, with the comment added under the note. describe-photo is NOT run again; the first description is reused.
OK entries: Gwen copies them into the catalogue file.

## House rules (do not change)
- The estimate is Ines's. Nothing here suggests, guesses or fills a price.
- No maker's name unless it is in the note.

`agents/catalogue-all-in-one.md` is the old one. `run.py` does not call it.
