# Working rules

`SPEC.md` is the source of truth, and `openapi.yaml` is the HTTP contract. Read both before changing code.

- Do not add behaviour that the spec does not require.
- If the spec is wrong or unclear, stop and ask. Do not work around it.
- When a requirement changes, update the spec's change log in the same PR.
- Write the test first and see it fail. Its name starts with the requirement ID, such as `[FR-13] is expired exactly at expires_at`.
- Do not use real delays in tests. Inject the clock.
- Keep `src/domain/` free of HTTP and storage imports. `src/main.ts` connects the parts.
- Never log or store IP addresses or request headers. Log only the fields in NFR-2.
- Use Conventional Commits.

Before finishing, run:

```sh
npm run lint && npm run typecheck && npm test && npm run build
```
