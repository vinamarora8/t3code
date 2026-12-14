# Fork rules

This checkout is my personal fork of T3 Code: the `qol` branch on top of an upstream
release tag. These rules override AGENTS.md where they conflict.

- Only change the web frontend (`apps/web`). The installed desktop app supplies the
  server, so server, desktop, mobile and contract changes won't take effect.
- Put fork code in new files under `apps/web/src/fork/`. Touch upstream files only for
  one-line hooks, so rebases stay painless.
- Whenever you add, change or remove a fork feature, update the Changelog under
  "About this fork" at the top of `README.md`, in the same commit. Each feature is one
  bullet: a short bold title with its main file, and details as sub-bullets.
- When rebasing onto a new upstream tag, update "Currently based on upstream vX" there.
- Never push to `upstream` or open PRs against pingdotgg/t3code. Push only to `origin`.
- Skip upstream's contributor checklist (translations, mobile, every-surface pass, PR
  evidence). This fork is for my own use.
