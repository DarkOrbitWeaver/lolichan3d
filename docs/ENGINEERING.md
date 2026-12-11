# Engineering standard

Use strict TypeScript and immutable document operations. Scene/render resources are derived from document data and explicitly disposed. Keep touch and camera state separate from artwork. Each committed stroke is one history transaction; live preview must be cancellable. Never silently flatten or destroy artwork during topology changes. Model and image import are untrusted; validate resource limits before decoding wherever possible.

Keep dependency versions pinned in the lockfile. Run `npm audit`, `npm test`, `npm run build` and `npm run test:e2e` before releases. Desktop-emulated touch tests are not phone performance tests. Use real low-end Android hardware for release acceptance. Keep Android shell minimal, with origin-restricted file messaging and no Internet permission. Never commit signing keys, personal project files, downloaded toolchains, node_modules or build output.
