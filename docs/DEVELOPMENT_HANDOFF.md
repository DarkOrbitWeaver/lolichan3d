# Development handoff — 2026-12-11

## Current baseline
New repository cloned under RAMCA starter-project/lolichan3d. Initial v0.1.0 implemented, not a completed full editor. Source and features are described in README. Portable Node 22.16.0 was downloaded from nodejs.org and SHA-256 verified; it lives in ignored .tools. Long Windows sandbox paths required tar.exe rather than Expand-Archive. No global installation.

## Evidence
- Production TypeScript/Vite build succeeded.
- Document/history, primitive atlas/bowl and mesh codec unit suites: 8 tests passed.
- Chrome Playwright Pixel 5 viewport end-to-end: dispatched touch start/move/end, verified saved brush marks, undo/redo, added layer, camera action, bowl, cutaway control, OBJ import, offline reload of saved document, GLB header/export and no page exceptions.
- Screenshot captured at test-results/mobile-editor.png; inspected initial version, corrected overlapping newly created primitives and added focus.
- Dependency audit initially found Preact, Vite and Vitest vulnerabilities; upgraded to patched versions and reached zero advisories. Recheck when installing or updating.
- Android SDK, JDK and Gradle unavailable on local PC. Native project and GitHub Actions build workflow added. Native compilation and actual device behavior are not verified locally. GitHub Actions run 48875624722 concluded startup_failure with no jobs; the API did not expose a specific underlying cause. No APK was produced.

## First unfinished items
1. Confirm hosted Android build; validate APK on target low-end phone in airplane mode, import/export through SAF, orientation and renderer recovery.
2. Implement proper projected seam-aware painting and memory-budgeted sparse tile storage; validate interior picking across cutaways, imported UV seams, and brush latency.
3. Add non-destructive geometry and sculpting, spatial strokes, advanced layers and accessible precision controls.
4. Refine mobile visual design after direct friend feedback; verify actual touch ergonomics.
5. Establish release signing and durable project backups.

Do not describe the remaining roadmap as implemented. Keep this ledger current. See ROADMAP and ENGINEERING.
