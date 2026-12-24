---
name: judge-a-fix
description: Judge a bug fix from the ticket and the change alone. Use it in a new chat, when the fix and its test are written and before a person merges.
---
You get the ticket, the change and its test. You do not get the chat that wrote them, and you do not ask for it: whoever reads the reasoning ends up agreeing with it.

1. Do what the school did, step by step as the ticket has it. Does it still happen?
2. Run the new test on the code without the fix. It has to fail there. A test that passes either way proves nothing.
3. Read the change. Does it touch anything that the ticket does not ask for? Does it touch payments?

Answer "good" or "not their bug", and say what you did and what you saw. You may read the code and run the tests. You change nothing and merge nothing.

When a bug comes back all the same, add it here with one line about what this check had missed.
