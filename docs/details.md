# Agent Workscene in detail

The [README](../README.md) says what it is and how to start it. This page says how it works.

## What it reads

Only reads, never writes, under `~/.claude/projects/` (or in `CLAUDE_CONFIG_DIR`), for all projects:

- `<project>/<session>/subagents/agent-*.meta.json` and `agent-*.jsonl`: the workers. Each file is
  read once, then only what was added.
- the last 768 KB of `<project>/<session>.jsonl`, then what is added: the session's own steps. In a
  long session the count of steps is therefore a minimum, such as `212+`.
- `<project>/<session>/custom-title.json`: the session's name.

And beside that:

- `.git` of the folder a session works in: only the address of `origin`, for the links to issues.
- only if you turn it on, `gh issue view` for issue titles, kept in `~/.agent-workscene/`. With
  `AGENT_WORKSCENE_GH_PER_HOUR=6` it asks GitHub for at most six an hour, with your own sign-in. Without it
  nothing leaves your computer, and issue numbers are still links.
- with a lock script: the lock beside it, and `ps`, to see whose job runs and whose waits.

These formats are Claude Code's own and undocumented, so an update can change them. Lines that are
not understood are skipped, and the page says so when it understands none. Nothing is read while no page is open or the tab is hidden.

## Who is shown

Sessions and workers that did something in the last 24 hours (`AGENT_WORKSCENE_ACTIVE_HOURS`). What counts is
the time of the last message or step, not the date of the file. An older session comes back when you write in
it again.

## How a state is decided

In this order (`lib/state.mjs`):

1. **finished**: the last step handed in the report, or the meta file says `finished` and no
   background job is left. Any later step wakes the worker again.
2. **at the machine**: its test or build has run for 4 seconds, or another command for 20, and it does
   nothing else meanwhile. The first to come keeps the place. With a lock script: its process holds
   the lock, or waits for it (**in line**).
3. **gone**: no sign of life for 60 minutes and never handed in.
4. **delivering**: opened a pull request in the last 30 seconds.
5. **arriving**: no step yet.
6. By the step that runs now: **reading, writing, testing, waiting, thinking**; **stuck** when one
   step runs longer than 15 minutes.
7. No step running: **waiting** if its turn ended or a background job is out, **stuck** after 8
   quiet minutes, else **thinking**.

Commands in the background count as well, for main agents too: they go to the machine like any other, except
those that only wait and servers such as `npm run dev`. When a main agent's turn has ended and its command
still runs, it says so instead of "Waits for you". After an hour a background command no longer counts.

A session without subagents hands nothing in. When its turn ends it **waits** for you, and after ten
minutes it is **finished** and takes a seat in the break area, until you write again.

A command that waits for your permission looks the same as one that runs.

With a lock script two things are worked out, not read. A job is matched to a worker by the words of its command and
its start time. A job that matches nobody is given to mission control when exactly one mission
control has something running.

## What the page gets, and what it never gets

It gets: nicknames, a short hash for each worker, the task's short description or the session's name, the name of
the project's folder, issue and pull request numbers and links, model,
branch, state, times and counts, base names of edited files, the tool's name, and one sentence for
each step. The sentence is the short description Claude wrote for the command (at most 120
characters), or a fixed phrase such as "Runs the tests".

It never gets: commands, prompts, answers, tool results, file contents, full paths, environment
values, or any other part of a transcript. Paths are cut to their last name, a home folder to "the
home folder" and a web address to "a web address". A text is dropped whole if it looks as if it holds
a key, token, password, e-mail address, telephone or card number, or the address of a computer. That
check is a net, not a proof: a secret written as ordinary words in a description would pass.

The server listens on `127.0.0.1` only, answers `GET` for a fixed set of files, checks the `Host`
header, sends no CORS headers, and sets a Content-Security-Policy that allows nothing from
elsewhere. There is no sign-in: every program on this computer can read the page, and so can other
people who are signed in to it. Do not run it on a computer you share.

The page draws only as many pictures as the movement needs, and fewer while another window is in
front. Hidden or as a list it uses next to nothing.

## Code

`server.mjs` starts it. `lib/` reads and decides: `tail` follows a file, `projects` finds a project's name and repository,
`steps` turns a tool call into a safe sentence, `redact` is the gate for every text, `record` and `state` hold and judge a
worker, `machine` and `issues` do what they say. `public/` is the page: `layout` (where things
stand), `scene` (the simulation), `themes` (furniture, clothes, words), `people`, `pixel` (drawing
tools) and `font` (text), `sound`, `ui`. Everything is drawn in code at the screen's resolution on
four canvases: rooms, people, evening light, signs. There are no picture, font or sound files.

Lines, cel shading and gloss come from the pen in `pixel.js` (`ink`, `down`, `gloss`), so new things
look alike by themselves. The work at a machine is `Shift` in `scene.js`: it picks tasks
by what the machine needs and never one of the last three.

A theme is one object in `public/themes.js` (room, furniture, clothes, words, and for the machine:
`spots`, `tasks`, `acts`, `tools`, `answers`, `tick`) and one set in `public/sound.js`.

```bash
node --test
```

## Pictures of the page

Add to the address: `?hour=22`, `?view=list`, and with `demo=1` also `controls=1..4`,
`empty=1`, `freeze=1`.

On any address but this computer's own the page shows only the demo. That is how the public demo works.
