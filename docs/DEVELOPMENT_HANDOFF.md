# Development handoff — 2026-12-11

## Current baseline
New repository cloned under RAMCA starter-project/lolichan3d. Initial v0.1.0 implemented, not a completed full editor. Source and features are described in README. Portable Node 22.16.0 was downloaded from nodejs.org and SHA-256 verified; it lives in ignored .tools. Long Windows sandbox paths required tar.exe rather than Expand-Archive. No global installation.

## Evidence
- Production TypeScript/Vite build succeeded.
- Document/history, primitive atlas/bowl and mesh codec unit suites: 8 tests passed.
- Chrome Playwright Pixel 5 viewport end-to-end: dispatched touch start/move/end, verified saved brush marks, undo/redo, added layer, camera action, bowl, cutaway control, OBJ import, offline reload of saved document, GLB header/export and no page exceptions.
- Screenshot captured at test-results/mobile-editor.png; inspected initial version, corrected overlapping newly created primitives and added focus.
- Dependency audit initially found Preact, Vite and Vitest vulnerabilities; upgraded to patched versions and reached zero advisories. Recheck when installing or updating.
- GitHub Actions runs 48875624722 and 48875974924 concluded startup_failure with no jobs. Local Android build now succeeds independently of hosted CI.
- Local native build: checksum-verified Temurin JDK 17.0.21.1+2, Gradle 8.9, Android SDK manager 19.0, SDK platform 35 and build-tools 35.0.0 (AGP also provisioned 34.0.0). Latest SDK manager failed due to the long Windows path; temporary L: mapping resolved tool path limitations. Gradle assembleDebug succeeded (33 tasks, 88 seconds); second offline build succeeded and used the same signing certificate. AAPT confirmed no requested permissions. Java compiler emitted a deprecated API note; this is not a compilation error.
- APK: release/Lolichan3D-0.1.0-debug.apk, 1,378,058 bytes, SHA-256 60F780A96CDBA12AA497A367CAF071A583CA3EF9BE3621D8F6D99B8031EA18B2. apksigner verified v2 signature. ADB install succeeded on Samsung Galaxy A52 SM-A525F, Android 14/API 34, 1080x2400, approximately 5.37 GiB RAM visible to kernel, WebView 158.0.8127.92. Android measured a 2682 ms cold activity launch. On-device screenshot visibly rendered the sphere, controls and saved-local status. Phone entered sleep before further touch tests; do not claim native drawing, recovery, SAF or airplane-mode tests have passed.
- Cleanup verified: removed the temporary Android toolchain/cache, android/.gradle, android/app/build, prior Node archive/checksum and audit scratch file; removed temporary L: mapping and stopped the ADB server started for testing. About 1,838 MiB free space gained. The APK, existing Node runtime, web dev dependencies and .tools/android-signing/debug.keystore are retained. The latter is necessary for compatible updates to the installed debug APK and must never be committed. No global Java/Gradle/SDK install or PATH edits. USB debugging on phone was not changed.
- Native build script and Gradle debug signing configuration now retain a local debug key if present; subsequent builds need the disposable toolchain provisioned again. See README.

## First unfinished items
1. Validate APK on actual unlocked phone: finger painting/undo, process recovery, SAF import/export, airplane mode, orientation and renderer recovery. Test friend's actual low-end target separately.
2. Implement proper projected seam-aware painting and memory-budgeted sparse tile storage; validate interior picking across cutaways, imported UV seams, and brush latency.
3. Add non-destructive geometry and sculpting, spatial strokes, advanced layers and accessible precision controls.
4. Refine mobile visual design after direct friend feedback; verify actual touch ergonomics.
5. Establish release signing and durable project backups.

Do not describe the remaining roadmap as implemented. Keep this ledger current. See ROADMAP and ENGINEERING.
