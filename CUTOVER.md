# Modern gateway cutover requirements

This is a preparation checklist, not authorization to deploy. A repository merge
does not switch ChapmanPi3 to the modern gateway. The family display and radio
gateway must remain available during validation.

## Separate the installations

- The live gateway uses its existing `gateway.service`, site configuration,
  database, nginx authentication, and physical serial receiver.
- The modern preview uses `dev/preview-server.js`, synthetic telemetry, and
  localhost-only ports. It does not write the production database or open serial.
- Gateway replay uses a separate database and `GATEWAY_REPLAY_FILE`. Its HTTP
  listener defaults to localhost, and native serial loading is skipped.

Use the M2 workstation for repository work and remote administration. Do not
replace the live working tree, stash untracked credentials, create a competing
service, or run the gateway against the production database to test a candidate.

## Prerequisites for a future production change

1. Identify the current service unit, command, working directory, nginx root and
   proxy configuration, listener bindings, and configuration authority. Preserve
   any site-local modules and credentials without committing their values.
2. Review the exact candidate commit and pass `npm test` on a compatible runtime.
   See [MODERNIZATION.md](MODERNIZATION.md) for runtime limitations.
3. Validate native serial bindings for the target Node/CPU combination in an
   isolated release. `--ignore-scripts` is appropriate for preview tests and is
   insufficient evidence that a real radio gateway will start.
4. Obtain a consistent, protected backup of database/configuration, service and
   nginx files. Test restoration without overwriting the live installation.
5. Stage and test modern `/` and retained legacy routes through an isolated nginx
   configuration. The repository has no `httpServer.js`; the Pi's web-serving
   authority must be inspected rather than assumed.
6. Run a hardware-free soak for at least 24 hours and record resource behavior.
   A soak does not replace real-radio acceptance after approved cutover.
7. Define a maintenance window, explicit service switch, acceptance checks, and
   rollback to the previous code, configuration, and compatible data snapshot.

## Acceptance and rollback

After a separately approved cutover, verify gateway health, authentication,
listener boundaries, modern and legacy assets, Socket.IO telemetry, graph history,
settings preservation, sensor freshness, and appropriate physical controls.
Confirm that only one process owns the radio. Keep display validation separate
from gateway validation; Chromium monitoring must not be reset accidentally.

If validation fails, stop the candidate using the existing service management
procedure, restore the prior release/configuration, and restart the original
service. Use a compatible data snapshot if a reviewed data migration occurred.
Do not delete either database or old storage as part of an acceptance test.

Record candidate and previous commits, backup references, health evidence, and
remaining risks. CHAP's repository and host-selection rules still apply.
