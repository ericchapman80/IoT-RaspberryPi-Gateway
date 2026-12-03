# Dependency modernization

## Validated baseline

The checked-in runtime pin is Node 17.4.0. The package manifest already uses
Socket.IO 4, serialport 9, NeDB 1.8, and Nodemailer 6. The modern UI remains a
preview until separately approved deployment. Earlier modernization notes
described obsolete versions and must not be used as an upgrade recipe.

`npm test` validates metric fixtures, the production event contract, preview
authentication, and an isolated gateway replay. Run `npm ci --ignore-scripts`
first. No native serial module or hardware is needed for replay. CI checks the
Node 17.4.0 baseline and Node 20.20.2 compatibility. Both are old runtimes;
passing these checks does not establish current security support.

## Known compatibility boundary

Node 26 fails in the existing NeDB dependency because it calls removed
`util.isDate` APIs. Do not solve this with a global compatibility shim. Review a
maintained datastore replacement together with its on-disk format, migration,
and rollback before selecting a supported Node runtime. Native serial bindings
need a separate check for the Pi 3 architecture and selected Node ABI.

## Upgrade sequence

1. Inventory deployed versions, local modules, credentials, storage, and radio
   dependencies without replacing the running installation.
2. Select an actively maintained Node release and compatible dependencies. Check
   native serial support on the actual target architecture.
3. Test fixture and replay behavior in a separate release directory, including
   Socket.IO compatibility with both modern and legacy clients.
4. Back up the database and site configuration and validate a restore in isolation.
5. Request a separate production cutover with the previous release and storage
   available for rollback. Never use a dependency install as an implicit cutover.

Keep the existing radio protocol and Socket.IO event contract stable. Avoid
forced dependency upgrades, datastore rewrites, and native builds on the running
Pi during household use. Refer to [Node support status](https://nodejs.org/en/about/eol)
when selecting the future runtime.

## Dependency audit, 2026-12-03

Compatible JSON5 2.2.3 and nconf 0.11.4 updates reduce the lockfile audit from
16 to 14 findings: 4 critical, 7 high, and 3 moderate. The remaining legacy
dependencies, including NeDB, require a separate migration review. This change
is not a clean security audit or approval to deploy the modernization on the Pi.
