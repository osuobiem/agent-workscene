# Agentorama

> An early version. It is made and used on macOS; Linux, Windows, Safari and Firefox are still being tested.

A live view of your Claude Code sessions, as a small management game. Every session sits at a desk
in the room *Sessions*, and you see what each of them is doing right now. A session that starts
subagents becomes a *mission control* on a balcony of its own, with its workers at their desks below.

## Start

```bash
node server.mjs
```

Then open <http://localhost:4777>. It needs Node 22 and nothing else: no packages, no build.
`http://localhost:4777/?demo=1` shows invented workers in every state, without real data.

## Look around

- Point at somebody for their name, issue and current step. Click for everything: task, project and issue,
  model, time, last ten steps, files, branch, pull request.
- **Factory, Office, Kitchen, Spellworks**: the same workers in another place, with its own machine,
  work, clothes and sounds. The choice is remembered.
- **List** (key `L`) shows the same facts as a table. It is what you get first if your system asks
  for reduced motion.
- Keys: `Tab` or the arrows move between people, `Enter` opens, `Escape` closes, `S` is the sound, `F` is
  fullscreen. In fullscreen the bar and the pointer leave after three quiet seconds and come back
  with any movement or key.
- Day and night follow your clock.

**Sound** is off until you press it. Then there is a soft background for the place, and short sounds
for the work at the machine and when somebody arrives, starts to write or test,
delivers, finishes or gets stuck, and when the machine starts and ends. They take turns, at
most one a second; only the work at the machine sounds with the movement. Your choice and the volume are remembered, but a browser allows sound only after a
click or key: until then the button says "Sound paused". It is silent while the tab is hidden, also
for finished and stuck, because a hidden page asks the server for nothing.

| In the picture | It means |
| --- | --- |
| Lamp on a desk: green, amber, red | working, waiting, stuck |
| Dots, a clock, a red `!` beside a head | thinking, waiting, stuck |
| The furnace, the big copier, the oven, the dragon | a test, a build or another long command runs. `2 more` on its sign: so many others run at the same time |
| The room *Sessions* | sessions without subagents. A plate shows the issue, or else the project |
| A person in the line | only with a lock script (see Settings): waits for the machine and does nothing else |
| A parcel in the line | the same: that worker's job waits while the worker does something else. `boss` is mission control's, `other` is nobody we know |
| A robot or a ghost at the machine | the job belongs to somebody who is busy elsewhere |
| Break area | finished in the last 25 minutes |
| Shelf | one piece for each task finished today |

For screenshots: `?hour=22`, `?view=list`, and with `demo=1` also `controls=1..4`,
`empty=1`, `freeze=1`.

## What it reads

Only reads, never writes, under `~/.claude/projects/` (or in `CLAUDE_CONFIG_DIR`), for all projects:

- `<project>/<session>/subagents/agent-*.meta.json` and `agent-*.jsonl`: the workers. Each file is
  read once, then only what was added.
- the last 768 KB of `<project>/<session>.jsonl`, then what is added: the session's own steps. In a
  long session the count of steps is therefore a minimum, such as `212+`.
- `<project>/<session>/custom-title.json`: the session's name.

And beside that:

- `.git` of the folder a session works in: only the address of `origin`, for the links to issues.
- only if you turn it on, `gh issue view` for issue titles, kept in `~/.agentorama/`. With
  `AGENTORAMA_GH_PER_HOUR=6` it asks GitHub for at most six an hour, with your own sign-in. Without it
  nothing leaves your computer, and issue numbers are still links.
- with a lock script: the lock beside it, and `ps`, to see whose job runs and whose waits.

These formats are Claude Code's own and undocumented, so an update can change them. Lines that are
not understood are skipped, and the page says so when it understands none. Nothing is read while no page is open or the tab is hidden.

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

## Settings

None are needed. As environment variables, or in `~/.agentorama/config.json` (names in brackets).
`AGENTORAMA_DIR` puts that folder somewhere else.

| Variable | Default |
| --- | --- |
| `AGENTORAMA_PORT` (`port`) | `4777` |
| `AGENTORAMA_PROJECTS_DIR` (`projectsDir`) | `~/.claude/projects` |
| `AGENTORAMA_PROJECTS` (`projects`) | all; or parts of folder names, such as `shop, blog` |
| `AGENTORAMA_ACTIVE_HOURS` (`activeHours`) | `24` |
| `AGENTORAMA_HEAVY_SCRIPT` (`heavyScript`) | none; a script that lets one job run at a time |
| `AGENTORAMA_HEAVY_LOCK` (`heavyLock`) | `.heavy.lock` beside it |
| `AGENTORAMA_REPO` (`repo`) | none; `owner/name` for projects without a GitHub address of their own |
| `AGENTORAMA_GH_PER_HOUR` (`ghPerHour`) | `0`: never call `gh` |
| `AGENTORAMA_STUCK_MINUTES` (`stuckMinutes`) | `8` |
| `AGENTORAMA_STUCK_RUNNING_MINUTES` (`stuckRunningMinutes`) | `15` |
| `AGENTORAMA_SILENT_MINUTES` (`silentMinutes`) | `60` |

With `AGENTORAMA_HEAVY_SCRIPT` the machine belongs to that script alone: whoever holds its lock (a
folder with a file `pid`) works the machine, and the others stand in line.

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
