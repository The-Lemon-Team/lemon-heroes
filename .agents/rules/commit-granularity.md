# Commit Granularity & Separation Rule

## Core Rule: Separate Big Commits by Logical Boundary
- **No Monolithic `git add -A` Commits:** Never lump multiple distinct features, refactors, UI rework, seed updates, and binary/media assets into one large commit.
- **One Logical Concern per Commit:** Split changes into focused, self-contained commits that each compile and pass relevant tests:
  1. **Schema / Backend Domain & API** (e.g. `feat(actors): add character skills schema, seed, and matching API`)
  2. **MCP / Integration Sync** (e.g. `feat(mcp): expose character skills and batch asset tools`)
  3. **Frontend UI & Modals** (e.g. `feat(showcase): add skills portfolio, avatar crop, and asset modals`)
  4. **Static Media / Avatars / Seeds** (e.g. `chore(assets): add Alisa avatars and update actor/proposal seeds`)
- **Commit Early, Commit Incrementally:** Commit as soon as one logical unit is implemented and verified instead of letting 20+ files accumulate across tasks.
- **Conventional Commit Format:** Use `<type>(<scope>): <summary>` (`feat`, `fix`, `refactor`, `chore`, `docs`, `test`) so timelines and changelogs map cleanly to individual tasks/bounties.
