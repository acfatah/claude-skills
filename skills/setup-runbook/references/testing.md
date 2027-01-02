# Testing a runbook

Read this only when the user chose a test. The user's own setup must stay
untouched.

| Option | Covers | Does not cover |
|---|---|---|
| **Temporary home folder** | Links, config files, per-user installs, final checks | Packages, services, missing tools |
| **Container** | Also packages and a truly empty machine | Desktop, login and hardware steps |

## Temporary home folder

Run each step in a fresh clone. `<scratch>` is the harness scratchpad:

```bash
T=$(mktemp -d <scratch>/setup-test.XXXXXX)
git clone -q . "$T/clone"
cp SETUP.md "$T/clone/"
env -i HOME="$T" PATH="$PATH" TERM="$TERM" LANG=C.UTF-8 \
  bash -c 'cd "$HOME/clone" && <commands of one step>'
```

- **The clone holds only commits.** Copy in every uncommitted file the steps
  need, as the `cp` line does.
- **Keep `env -i`.** A variable inherited from the user's own setup can send
  a tool to the real folders, or make it report success for missing files.
- **Run each check twice,** before and after its step. The first run must
  fail and the second must pass, or the check proves nothing.
- **`PATH` still finds installed tools,** so this does not prove that the
  tool list is complete. Say so in the report.

## What a temporary home does not isolate

- **Programs with a server or a socket,** such as tmux, Docker, databases and
  agents. They can reach the user's running one through `/tmp`, a port or a
  system socket. Use a container, or a private mount and process namespace
  with an empty `/tmp`. Before any command that stops something, prove that
  it cannot see the real one.
- **`sudo`, system packages and services.** Use a container or a virtual
  machine, and otherwise list these steps as untested.

## Container

- **Ask before pulling an image,** and use the system the runbook targets.
- **Start with nothing extra installed,** so the survey and the package step
  are tested too.
- **Mount nothing from the home folder,** and never the Docker socket. Copy
  the clone in.
- **Remove only the container you started.**

## After the test

Fix the runbook, then run the corrected step again. List the steps that
passed and the ones that did not run, with the reason. Remove the "Not tested
end to end" note only when every step that is not by hand ran in order, from
an empty start.
