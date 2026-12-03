# Gateway runtime modernization candidate

The candidate pins Node 22.23.5, a security release with an official Linux ARMv7
binary. It replaces unmaintained NeDB 1.8 with `@seald-io/nedb` 4.1.2 through an
npm alias so the existing callback interface and `require('nedb')` stay intact.
SerialPort 13 uses Node-API native prebuilds and the modern constructor/parser
API. Nodemailer 10.6.3 and nconf 0.13.0 replace their vulnerable predecessors.
Compatible transitive package updates are recorded in the lockfile.

The legacy speed-test API is preserved. An explicit XML parser override to
0.6.2 removes its advisory without switching to an executable-downloading speed
client or implicitly accepting new provider terms. XML array/attribute behavior
is covered by a fixture. Existing private site providers must be retained as
reviewed overlays during staging, not overwritten by the example provider.

## Evidence and limits

- Complete metric, UI-contract, authenticated preview, gateway replay, weather,
  and migration suites pass on M2 with the exact Node 22.23.5 runtime.
- Migration fixtures verify legacy JSON-line documents, date markers, tombstones,
  settings preservation, compaction and reopen behavior.
- Native module load and newline framing are verified using SerialPort's mock
  binding. No physical device is opened by these tests.
- The package contains a Linux ARMv7/glibc prebuild. Upstream builds this target
  on a best-effort basis; loading it with the selected Node on the actual Pi is
  a mandatory deployment gate. Presence of a binary is not proof of compatibility.
- Both official Node archives are checked against the upstream SHA256 manifest.
- The candidate npm audit reports zero known advisories as of 2026-12-03. This
  does not audit the operating system, embedded legacy web assets, credentials,
  private overlays, or hardware behavior.

## Before production

Finish the resource baseline before modifying the running installation. Inspect
actual service/nginx authority and retain intended site changes. Verify target
native loading without opening the in-use radio. Stage a separate release and
validate a protected copy of production data and all private helpers. Do not
replace storage or overwrite the old release during acceptance.

At the approved window, stop the existing gateway writer briefly, capture a
consistent protected backup, and copy its data into the candidate release. Keep
the original database intact for rollback. Validate the staged data before
switching the existing service; never create a competing radio owner. Preserve
nginx authentication, TLS paths, and loopback-only backend listeners.

OS support and SD-card health remain separate deployment risks. Application
package remediation does not resolve them. Plan a supported OS/storage path if
current vendor security support or card reliability cannot be established.

Sources: [Node release](https://nodejs.org/en/blog/release/v22.23.5),
[SerialPort platform support](https://serialport.io/docs/guide-platform-support/),
[maintained NeDB fork](https://github.com/seald/nedb).
