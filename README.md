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
