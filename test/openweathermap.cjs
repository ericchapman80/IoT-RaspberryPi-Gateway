const fs = require('fs'), vm = require('vm'), assert = require('assert');
const path = require('path'), {EventEmitter} = require('events');
const source = fs.readFileSync(path.join(__dirname, '../metrics/_LowPowerLab/openWeatherMap.js'), 'utf8');
const cases = [
  ['missing configuration', {noConfig: true}],
  ['network failure', {networkError: true}],
  ['timeout', {timeout: true}],
  ['missing response', {missingResponse: true}],
  ['HTTP 401', {status: 401, body: '{"message":"private"}'}],
  ['HTTP 500', {status: 500, body: 'oops'}],
  ['bad JSON', {body: '<html>error</html>'}],
  ['null JSON', {body: 'null'}],
  ['missing measurements', {body: '{}'}],
  ['invalid types', {body: '{"main":{"temp":"72","humidity":40,"pressure":1013}}'}],
  ['stream failure', {streamError: true}],
  ['aborted response', {aborted: true}],
  ['oversized response', {body: 'x'.repeat(65537)}],
  ['database failure', {dbError: new Error('private')}],
  ['missing node', {missing: true}],
  ['valid weather', {body: '{"main":{"temp":72,"humidity":40,"pressure":1013}}', success: true}]
];
(async function () {
  for (const [label, o] of cases) {
    const logs = [], messages = [];
    let requests = 0, destroyed = 0, timeout;
    const req = new EventEmitter();
    req.setTimeout = (ms, cb) => { assert.equal(ms, 15000); timeout = cb; };
    req.destroy = () => { destroyed++; req.emit('error', new Error('private destroy error')); };
    const transport = {get: (url, cb) => {
      requests++;
      assert(url.startsWith('https://api.openweathermap.org/'));
      queueMicrotask(() => {
        if (o.networkError) { req.emit('error', new Error('private request URL')); return; }
        if (o.timeout) { timeout(); return; }
        if (o.missingResponse) { cb(); return; }
        const res = new EventEmitter();
        res.statusCode = o.status || 200;
        res.setEncoding = encoding => assert.equal(encoding, 'utf8');
        res.destroy = () => { destroyed++; res.emit('aborted'); };
        cb(res);
        if (o.streamError) res.emit('error', new Error('private stream error'));
        else if (o.aborted) res.emit('aborted');
        else res.emit('data', o.body);
        res.emit('end');
      });
      return req;
    }};
    const ctx = {
      exports: {}, console: {log: m => logs.push(m)},
      io: {sockets: {emit: (event, m) => logs.push(m)}},
      db: {findOne: (q, cb) => cb(o.dbError, o.missing ? null : {_id: 20})},
      processSerialData: (m, synthetic) => messages.push([m, synthetic]),
      process: {env: o.noConfig ? {} : {OPENWEATHER_API_KEY: 'test-only', OPENWEATHER_CITY_ID: '123'}},
      require: name => { assert.equal(name, 'https'); return transport; }
    };
    vm.runInNewContext(source, ctx);
    ctx.exports.events.weatherPoll.scheduledExecute({_id: 20});
    await new Promise(setImmediate);
    assert.equal(messages.length, o.success ? 1 : 0, label);
    assert(!logs.join(' ').includes('private') && !logs.join(' ').includes('https://'), label + ' leaked details');
    assert(logs.length <= 2, label + ' completed more than once');
    if (o.success) assert.deepEqual(messages[0], ['[20] F:72 H:40 P:29.91', true]);
    if (o.dbError || o.missing || o.noConfig) assert.equal(requests, 0);
    if (o.timeout || label === 'oversized response') assert(destroyed > 0);
    console.log('PASS', label);
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
