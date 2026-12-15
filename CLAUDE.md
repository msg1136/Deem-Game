# Deem game — notes for Claude

- Design source of truth: `docs/design/01_CANONICAL_DECISIONS_AR.md` and `src/data/*.json` (copied from the handoff package). `prototype`/`archive` in the handoff are historical only.
- The owner speaks Arabic; UI text is Arabic with `rtl: true` (use `arabicText` in `src/ui/text.ts`).
- Keep rules engine-free in `src/logic/` with Vitest tests; scenes only wire them up.
- All art is placeholder (`ph_*` textures in `src/ui/placeholderArt.ts`) until production atlases exist. Never present placeholders or missing audio as final.
- Implementation plan order: docs/design/09_IMPLEMENTATION_PLAN_AR.md. Do not publish or deploy publicly without the owner's request.
- Checks: `npm test`, `npm run typecheck`, `npm run build`.
