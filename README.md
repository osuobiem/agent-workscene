# Agentorama

**Watch your Claude Code agents at work, in a tiny tycoon world.**

[**Try the demo**](https://osuobiem.github.io/agentorama/) in your browser: invented workers, nothing to install.

[![A factory in which small workers sit at desks, one tends a furnace and others rest on sofas](docs/factory.png)](https://osuobiem.github.io/agentorama/)

Every Claude Code session on your computer gets a worker at a desk, and you see what each of them is
doing right now: reading, writing, testing, waiting for you, or stuck. A session that starts subagents
moves up to a balcony and leads a team of its own. Long tests and builds are done at the big machine.

| Office | Kitchen | Spellworks |
| --- | --- | --- |
| ![The office, with a big copier](docs/office.png) | ![The kitchen in the evening, with an oven](docs/kitchen.png) | ![The spellworks at night, with a dragon](docs/spellworks.png) |

> This is an early version. Its tests run on macOS, Linux and Windows; the page itself has been used
> in Chrome on a Mac. Firefox is not tested.

## Start

You need [Node](https://nodejs.org) 22 or newer, and nothing else: no packages, no build.

```bash
git clone https://github.com/osuobiem/agentorama.git
cd agentorama
node server.mjs
```

Then open <http://localhost:4777>. It finds your sessions by itself.

## Your data stays with you

- It only reads Claude Code's own files, and **nothing leaves your computer**.
- The page never gets your prompts, Claude's answers, commands, file contents or full paths. It gets
  short descriptions, such as "Runs the tests", names of files, branches and project folders, and times.
- Texts that look as if they hold a password, key or address are dropped. That check is a net, not a proof.
- Only your own computer can open the page. There is no sign-in, so do not run it on a computer you share.

[Exactly what is read, and what the page gets](docs/details.md)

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

### What you see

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

## Settings

None are needed. You can set these as environment variables, or in `~/.agentorama/config.json` (names in brackets).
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

To see the titles of GitHub issues, install [`gh`](https://cli.github.com) and set
`AGENTORAMA_GH_PER_HOUR=6`. It then asks GitHub for at most six titles an hour, with your own sign-in.

## Good to know

- Claude Code's files are not made for other programs, so an update of Claude Code can break this. The
  page says so when it can no longer read them.
- A command that waits for your permission looks the same as one that runs.
- Agentorama is an independent project. It is not made or endorsed by Anthropic.

## Help

Problems and ideas are welcome as [issues](https://github.com/osuobiem/agentorama/issues). Please do not
paste your session files there: they hold your conversations. [How it works](docs/details.md) is the
place to begin with the code, and `node --test` runs the tests.

[MIT licence](LICENSE)
