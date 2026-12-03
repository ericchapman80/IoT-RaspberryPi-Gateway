// Optional OpenWeatherMap metric. Credentials belong in the service environment.
const request = require('request');
const apiKey = process.env.OPENWEATHER_API_KEY;
const cityId = process.env.OPENWEATHER_CITY_ID;
const url = 'https://api.openweathermap.org/data/2.5/weather?id=' +
  encodeURIComponent(cityId || '') + '&units=imperial&appid=' + encodeURIComponent(apiKey || '');

exports.metrics = {
  F : { name:'F', regexp:/\bF\:(-?\d+\.\d+)\b/i, value:'', duplicateInterval:3600, unit:'°', pin:1, graph:1, graphValSuffix:'F', graphOptions:{ legendLbl:'Temperature', lines: { lineWidth:1 } }},
  H : { name:'H', regexp:/\bH\:([\d\.]+)\b/i, value:'', duplicateInterval:3600, unit:'%', pin:1, graph:1, graphOptions:{ legendLbl:'Humidity', lines: { lineWidth:1 }}},
  P : { name:'P', regexp:/\bP\:([\d\.]+)\b/i, value:'', duplicateInterval:3600, unit:'"', pin:1, },
}

exports.events = {
  weatherPoll : { label:'OpenWeatherMap : Status Poll', icon:'icon_weatherstation.png', descr:'Poll OpenWeatherMap status (HTTP GET)',
  nextSchedule: function(nodeAtScheduleTime) { return 600000; }, // runs every 10 minutes
    scheduledExecute: function(nodeAtScheduleTime) {
      function reportFailure(reason) {
        // Never include the API URL, response body, or raw error in logs.
        const message = 'OPENWEATHER STATUS GET FAIL: ' + reason;
        console.log(message);
        io.sockets.emit('LOG', message);
      }
      if (!apiKey || !cityId) { reportFailure('weather credentials or city are not configured'); return; }
      db.findOne({ _id : nodeAtScheduleTime._id }, function (err, nodeRightNow) {
        if (err) { reportFailure('database lookup failed'); return; }
        if (!nodeRightNow) return;
        request.get({url: url, timeout: 15000}, function (err, response, body) {
          if (err) { reportFailure('weather request failed'); return; }
          if (!response || response.statusCode !== 200) {
            reportFailure('weather service returned an unsuccessful response');
            return;
          }
          let weather;
          try { weather = JSON.parse(body); }
          catch (_) { reportFailure('weather service returned invalid JSON'); return; }
          if (!weather || !weather.main ||
              !['temp', 'humidity', 'pressure'].every(function (key) {
                return typeof weather.main[key] === 'number' && Number.isFinite(weather.main[key]);
              })) {
            reportFailure('weather service returned invalid measurements');
            return;
          }
          const pressure = weather.main.pressure * 0.0295300586;
          const fakeSerialMsg = '[' + nodeRightNow._id + '] F:' + weather.main.temp +
            ' H:' + weather.main.humidity + ' P:' + pressure.toFixed(2);
          processSerialData(fakeSerialMsg, true);
        });
      });
    },
  },
}

exports.motes = {
OpenWeatherMap: { //for OpenWeatherMap
    label  : 'OpenWeatherMap API',
    icon   : 'icon_thermostat_ct50.png',
    settings: { ip:'' } //blank will inherit ip value from global settings.json
  }
}
