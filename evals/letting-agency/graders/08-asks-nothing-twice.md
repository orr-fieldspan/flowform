---
type: llm
focus: { source: file, path: message.md }
weight: 1
---

PASS if this message asks at most six questions, and none that the call has answered: what ChatGPT goes by (income, how many people, when they want to move in), how long the landlord takes, how many do not come, how many papers are incomplete, how many contracts there are in a month.
FAIL if it asks one of these again, or more than six.
