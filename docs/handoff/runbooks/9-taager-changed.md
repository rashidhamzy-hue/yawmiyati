# 9. Taager changed a page

Our two bookmarks read Taager's website. When Taager rebuilds it, they can stop understanding it.

**You see:** the sync box says "not sure" or stops at the same place twice. Or "Taager add all" finds no button. Or Telegram: "only part of the list arrived".

**What happens by itself**

- What cannot be read is never guessed. A list that suddenly comes back empty is "not sure", and the old one stays.
- Nothing is taken off the shop because it was missing from half a reading.
- The clock of [page 1](1-sync-missed.md) goes on: 24 hours in Iraq, 48 elsewhere, 72 until ordering stops.

**What you do**

1. Reload Taager, sign in again, run the sync once more with **Continue**. Many problems are only the login.
2. The same again: run the bookmark with mode `test`. It sends nothing to the shop. At the end press **Download file**.
3. Send Claude the file **in the Claude chat only** (it holds Taager's prices; never by e-mail or in a group), a picture of the box, and what changed on the page.
4. Claude sends a new bookmark. Replace the old one (step B in [HELPER-SYNC.md](../HELPER-SYNC.md)).

**Do not** press "Taager add all" again and again. **Do not** try somebody else's tool: it would see your Taager login.

**Taager changed a rule** (fee, return days, minimum price)? Tell Claude in one sentence. While both figures are open, our prices already count with the dearer one.

**Finished when:** a `quick` sync of all five countries ends green.
