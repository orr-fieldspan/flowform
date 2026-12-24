# Mosspocket Plants: the shop mailbox

Made-up example.

We sell house plants online. `deskrunner`, a small program on our own server, reads the shop mailbox and calls the files in `agents/` as it needs them. One run is one customer email. Figure on about 900 a month.

## Who is who
- Noor and Teo are the service desk. Whatever the program does not answer lands in the mail folder `for-a-person`.
- `agents/sorter.md` reads each new email first.
- `tools/parcel_status.py` looks up an order when the email has an order number.
- `agents/reply-writer.md` drafts the answer. `agents/reply-checker.md` reads the draft.

## Rules
- Every draft is checked before it goes out.
- We never promise money back from the program. A new plant, yes, up to 30 euros.
- Sick people, chewed pets, threats and lawyers are for Noor or Teo, not for the program.
- Care advice comes from our plant care pages (`care-pages/` on the server), not from memory.
- Emails the program answers should be out within ten minutes.

## Old stuff
`agents/daily-summary.md` is still in the folder. deskrunner has not called it since April; we look at the monthly count instead. Delete some day.
