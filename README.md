RaspberryPi Gateway Home Automation & IoT Applications
----------------
[![Build Status](https://app.travis-ci.com/LowPowerLab/RaspberryPi-Gateway.svg)](https://app.travis-ci.com/LowPowerLab/RaspberryPi-Gateway)
[![GitHub release](https://img.shields.io/github/release/LowPowerLab/RaspberryPi-Gateway.svg)](https://github.com/LowPowerLab/RaspberryPi-Gateway)
[![GitHub issues](https://img.shields.io/github/issues/LowPowerLab/RaspberryPi-Gateway.svg)](https://github.com/LowPowerLab/RaspberryPi-Gateway/issues)
[![GitHub pull requests](https://img.shields.io/github/issues-pr/LowPowerLab/RaspberryPi-Gateway.svg)](https://github.com/LowPowerLab/RaspberryPi-Gateway/pulls)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Designed and coded by [Felix Rusu](lowpowerlab.com/contact), Low Power Lab LLC
<br/>

### Features:
- HTTPS secured with self signed certificate
- HTTP `auth_basic` authentication
- responsive & mobile friendly design
- realtime updated via socket.io websockets & node.js backend 
- [neDB](https://github.com/louischatriot/nedb) storage of node data and logs
- [flot](http://flotcharts.org/) front end graphs
- [nconf](https://github.com/indexzero/nconf) for easy global variable configuration maintenance
- [nodemailer](https://github.com/andris9/Nodemailer) for sending email (and SMS relayed via email)
- [Font-awesome](http://htmlpreview.github.io/?https://github.com/dotcastle/jquery-mobile-font-awesome/blob/master/index.html) icons for jQuery-Mobile

### LICENSE
This project is released under [CC-BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).<br/>
The licensing TLDR; is: You are free to use, copy, distribute and transmit this Software for personal, non-commercial purposes, as long as you give attribution and share any modifications under the same license. Commercial or for-profit use [requires a license](https://lowpowerlab.com/contact).
For more details see the [LICENSE](https://github.com/LowPowerLab/RaspberryPi-Gateway/blob/master/LICENSE)

### Details & Setup Guide
Please see the [PiGateway Guide](https://lowpowerlab.com/guide/gateway/) for all details requires to install this software.

### Video Overview & Demo
https://www.youtube.com/watch?v=F15dEqZ4pMM

### 3rd party custom gateway setup overview
https://www.youtube.com/watch?v=DP83RJeTpUY


### Optional OpenWeatherMap metric

`metrics/_LowPowerLab/openWeatherMap.js` polls every ten minutes and emits
synthetic temperature (Fahrenheit), humidity, and pressure (inHg) readings.
Configure `OPENWEATHER_API_KEY` and `OPENWEATHER_CITY_ID` in the gateway service
environment using a root-owned `0600` environment file. Never commit API keys
or full request URLs. Keep the existing weather node's metric selection when
adopting this module.

The module uses Node's built-in HTTPS client with a bounded response buffer; no
additional dependency is required. Requests time out after 15 seconds. Network errors, unsuccessful HTTP responses,
invalid JSON, invalid measurements, and database lookup failures produce a
sanitized diagnostic and return without generating telemetry. The gateway stays
running and can try again at its next scheduled poll. Existing valid readings
are preserved. Missing configuration also fails safely.

Run the dependency-free regression suite with:

```sh
node test/openweathermap.cjs
```

For an existing site-local copy, preserve its credential configuration and back
up the original outside the metric discovery directory before replacing code.
Validate JavaScript syntax and the regression suite before restarting only the
gateway service. Verify radio telemetry and weather telemetry afterward. Restore
the protected backup and restart the gateway if rollback is needed. Moving an
existing site's credentials into the environment is a separate deployment step;
this repository contains no site credentials.
## Modern development and deployment

The GitHub repository is the source of truth. The Raspberry Pi should run a
clean checkout of a reviewed commit; credentials, runtime configuration,
databases, logs, and TLS keys must remain outside Git.

The release candidate runtime is pinned in `.nvmrc` (`Node.js v22.23.5`) with
SerialPort 13. Target-native loading and a protected restore test are required
before switching an existing installation. Install and test in isolation with:

```bash
nvm install
nvm use
npm ci
npm test
```

The test command exercises fixture coverage for every bundled node module
without opening the serial device or modifying a database.

### UI modernization: before and after

The existing gateway UI remains available at `/legacy` during the migration.
The modernization adds a responsive dashboard with live metric cards, device
navigation, event activity, node detail drawers, sparklines, controls, and a
settings editor.

| Legacy UI | Modern UI |
| --- | --- |
| ![Legacy gateway UI](docs/screenshots/legacy-before.png) | ![Modern gateway UI](docs/screenshots/modern-after.png) |

These images were captured from the upstream legacy baseline and the safe
preview server. The modern screen is a synthetic preview; it does not
claim that the production Pi has already been cut over.

### One-command local setup

Use the checked-in helper for a test-only setup or a hardware-free UI preview:

```bash
./setup.sh test
./setup.sh preview
```

The preview binds only to localhost, on HTTPS port `17443` and uses the development credentials
`chap` / `chap`. Open `https://localhost:17443/`; the original interface is at
`https://localhost:17443/legacy/`. The preview never opens the serial device or
writes the production database. Use `./setup.sh gateway` only on the Pi, after
backing up its configuration and data and confirming the required native
`serialport` module is available for that Node/architecture combination.

### Health and live telemetry

The gateway exposes an authenticated `/healthz` endpoint through nginx. It
reports the running version, uptime, replay status, serial port, and age of
the last telemetry packet. The `/httpendpoint/` route accepts the existing
query-string ingestion format and broadcasts accepted values to connected
Socket.IO clients.

### Safe serial replay

Replay mode lets a second instance exercise the UI and realtime pipeline
without opening the production radio device:

```bash
GATEWAY_DB_DIR=data/replay-db \
GATEWAY_SOCKET_PORT=8180 \
GATEWAY_HTTP_ENDPOINT_PORT=8181 \
GATEWAY_REPLAY_FILE=test/fixtures/weather.log \
GATEWAY_REPLAY_INTERVAL_MS=2000 \
npm start
```

Use a separate nginx location or SSH tunnel for the replay ports. Never point
the replay instance at the production `data/db` directory.

### Authentication guidance

The current deployment uses nginx TLS plus HTTP Basic Authentication and an
htpasswd file. This is acceptable for a private LAN when the Pi firewall and
nginx allowlist are maintained, but it is not appropriate to expose directly
to the public Internet. For any externally reachable ingestion endpoint, set
`GATEWAY_API_TOKEN`; `/healthz` and `/httpendpoint/` then require:

```text
Authorization: Bearer <token>
```

Use a long random token stored in the service environment or a root-readable
environment file, never in `settings.json5` or Git. A future auth upgrade
should replace Basic Auth with an identity-aware reverse proxy or mutual TLS,
while preserving the private-LAN deployment option.

### Production deployment workflow

Merging this repository does not deploy the modern UI. Treat cutover as a
separately approved change; see [CUTOVER.md](CUTOVER.md). Keep existing site
configuration and untracked credentials out of commits and stashes.

1. Review and merge the GitHub pull request.
2. On the Pi, back up `data/`, `settings.json5`, `data/secure/`, and the systemd/nginx configuration.
3. Fetch the merged commit into a release directory.
4. Run `npm ci` and `npm test` before switching the service.
5. Stop the service briefly, switch the `/home/pi/gateway` symlink or checkout, and start it again.
6. Verify `/healthz`, the UI, Socket.IO updates, and a real weather packet.
7. Keep the previous release available for rollback until telemetry has been confirmed.


### Validation and runtime compatibility

`npm test` runs metric fixtures, production UI event-contract checks, and
localhost integration checks for the authenticated preview and isolated gateway
replay. The integration test uses a temporary database, clears fixture email
credentials, and never loads a native serial binding or opens a radio. Its test
processes and temporary files are removed on completion. `npm ci --ignore-scripts`
is sufficient for these checks, but not for running the real radio gateway.

CI exercises Node 22.23.5 on Linux and macOS. The runtime candidate uses a
maintained NeDB fork and current native SerialPort API. Additional migration
checks cover legacy datastore fixtures, native module load and mock serial
framing, and the XML parser used by the legacy speed-test interface. See
[MODERNIZATION.md](MODERNIZATION.md) for audit scope and target-hardware gates.
