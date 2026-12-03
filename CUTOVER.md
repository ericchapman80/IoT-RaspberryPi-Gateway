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

## Release assembly and rollback contract

Use a new immutable release directory and a separate versioned Node runtime.
Retain the existing service identity; change its command/working directory through
a backed-up override only at the approved window. A merge is not an in-place
pull, install, or deployment instruction.

Inventory and preserve site-local modules, helpers, settings, nginx files,
certificates, and authentication files. Review overlay hashes before assembling
the candidate; relative imports used by private providers must keep working.
The OpenWeatherMap module now reads `OPENWEATHER_API_KEY` and
`OPENWEATHER_CITY_ID` from a protected service environment file. Extract existing
values locally without printing them; preserve the original credential-bearing
module in the protected rollback backup. Do not copy credentials into the release
repository or public PR.

During the maintenance window, stop the existing gateway writer, create a mode
0600 backup under a mode 0700 directory, and verify its archive/hash and isolated
restore. Back up code, data, private overlays, configuration, units, and nginx
state. Copy data into the candidate release; keep the original data untouched.
A rollback restores the previous service/nginx configuration and original data;
telemetry written only to the candidate after cutover is retained separately and
may require reconciliation. Do not delete either copy.

Keep the family display and its diagnostic collector running throughout gateway
staging/cutover. Any SD-card I/O faults, uncertain configuration authority, failed
native load, failed restore, or broadened listener/authentication boundary stops
the deployment. Record real-radio telemetry only after the single-owner switch.
