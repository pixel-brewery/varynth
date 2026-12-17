# Varynth documentation contract

Apply the pinned Technical Writer for each implementation impact check. Read the audience guide only for materially affected views.

- Product handbook: `docs/product/<capability>/README.md`; technical handbook: `docs/architecture/<capability>/README.md`; sole customer feature catalog: `docs/features/index.md`. Maintain `docs/README.md` and the relevant audience indexes.
- New narrative documentation, source comments and commits are English. German is the default product language in locale catalogs. Existing German design and agreed-plan artifacts remain historical review evidence.
- Technical status values are `Implemented current state`, `Binding target architecture` and `Migration contract`. State what is implemented and tested separately from remaining acceptance obligations.
- Product pages describe complete user triggers, prerequisites, decisions, outcomes, limits and recovery. Technical pages define portable contracts, resource budgets, concurrency, trust, migration and acceptance before naming local implementation files.
- The feature catalog lists complete executable customer outcomes only. A prototype, schema, installed package or incomplete endpoint is not a production capability. Keep later cloud collaboration and public-store work out of implemented claims.
- OpenAPI owns generated API documentation and clients. Prisma owns generated model projections. Mosaik theme configuration owns generated DESIGN.md/COMPONENTS.md. Never maintain generated fields by hand.
- For each changed capability check events, automatic work, native/provider calls, exports, notifications and email. Record non-applicable consequences in working notes, not empty handbook sections.
- No billing plan, quota, service level or commercial price has been established. Do not invent one.
- Validate local links/anchors, status markers and generated contracts. Use configured focused tests and browser/runtime evidence; a schema or test fixture does not prove a real external provider call.
