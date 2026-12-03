// Isolated localhost checks: no native serial binding, radio, or production data.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const {spawn} = require('child_process');
const JSON5 = require('json5');
const root = path.resolve(__dirname, '..');
const children = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function request(base, route, headers = {}, body) {
  const url = new URL(route, base);
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).request(url, {
      rejectUnauthorized: false, method: body === undefined ? 'GET' : 'POST', headers
    }, res => {
      let text = '';
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => resolve({status: res.statusCode, text, headers: res.headers}));
    });
    req.setTimeout(5000, () => req.destroy(new Error('test request timed out')));
    req.on('error', err => { err.message = route + ': ' + err.message; reject(err); });
    req.end(body);
  });
}
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}
function start(file, env) {
  const child = spawn(process.execPath, [file], {cwd: root, env: {...process.env, ...env}, stdio: ['ignore', 'pipe', 'pipe']});
  child.output = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { child.output = (child.output + chunk).slice(-12000); });
  children.push(child);
  return child;
}
async function ready(child, base, route, headers) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('child exited: ' + child.output);
    try { return await request(base, route, headers); }
    catch (_) { await delay(100); }
  }
  throw new Error('child did not start: ' + child.output);
}
async function socket(base, headers = {}) {
  const initial = await request(base, '/socket.io/?EIO=4&transport=polling', headers);
  assert.equal(initial.status, 200);
  const sid = JSON.parse(initial.text.slice(1)).sid;
  const route = '/socket.io/?EIO=4&transport=polling&sid=' + sid;
  const postHeaders = {...headers, 'Content-Type': 'text/plain;charset=UTF-8'};
  const events = [];
  const send = async (name, ...args) => {
    const result = await request(base, route, postHeaders, '42' + JSON.stringify([name, ...args]));
    assert.equal(result.status, 200);
  };
  assert.equal((await request(base, route, postHeaders, '40')).status, 200);
  async function event(name) {
    for (let i = 0; i < 8; i++) {
      const index = events.findIndex(e => e[0] === name);
      if (index >= 0) return events.splice(index, 1)[0][1];
      const result = await request(base, route, headers);
      assert.equal(result.status, 200);
      for (const packet of result.text.split('\x1e')) {
        if (packet.startsWith('42')) events.push(JSON.parse(packet.slice(2)));
        if (packet === '2') await request(base, route, postHeaders, '3');
      }
    }
    throw new Error('missing socket event ' + name);
  }
  return {send, event};
}

(async () => {
  fs.mkdirSync(path.join(root, 'data'), {recursive: true});
  const dir = fs.mkdtempSync(path.join(root, 'data', 'validation-'));
  try {
    const [httpPort, httpsPort, socketPort, endpointPort] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
    const preview = start('dev/preview-server.js', {PREVIEW_AUTH: 'on', PREVIEW_HTTP_PORT: String(httpPort), PREVIEW_HTTPS_PORT: String(httpsPort)});
    const base = 'https://127.0.0.1:' + httpsPort;
    assert.equal((await ready(preview, base, '/')).status, 401);
    const auth = {Authorization: 'Basic ' + Buffer.from('chap:chap').toString('base64')};
    for (const route of ['/', '/legacy/', '/app.js', '/styles.css', '/images/icon_weatherstation.png']) {
      assert.equal((await request(base, route, auth)).status, 200, route);
    }
    assert.equal((await request('http://127.0.0.1:' + httpPort, '/')).status, 302);
    assert.equal((await request(base, '/socket.io/?EIO=4&transport=polling')).status, 401);
    const ps = await socket(base, auth);
    const definitions = await ps.event('METRICSDEF');
    assert(Object.keys(definitions.motes).length > 5);
    assert(definitions.metrics && definitions.events);
    assert.equal((await ps.event('UPDATENODES')).length, 3);
    await ps.send('GETGRAPHDATA', 20, 'F', Date.now() - 3600000, Date.now());
    const graph = await ps.event('GRAPHDATAREADY');
    assert.equal(graph.options.nodeId, 20);
    assert(graph.graphData.data.length > 50);
    console.log('PASS authenticated preview, legacy/assets, socket auth, definitions and history');

    const config = JSON5.parse(fs.readFileSync(path.join(root, 'settings.json5'), 'utf8'));
    for (const value of Object.values(config.settings.credentials || {})) value.value = '';
    const settingsFile = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsFile, JSON.stringify(config));
    const replay = start('gateway.js', {
      GATEWAY_SETTINGS_FILE: settingsFile, GATEWAY_DB_DIR: path.relative(root, dir),
      GATEWAY_SOCKET_PORT: String(socketPort), GATEWAY_HTTP_ENDPOINT_PORT: String(endpointPort),
      GATEWAY_HTTP_ENDPOINT_HOST: '127.0.0.1', GATEWAY_API_TOKEN: 'test-token-only',
      GATEWAY_REPLAY_FILE: path.join(root, 'test/fixtures/weather.log'), GATEWAY_REPLAY_INTERVAL_MS: '250'
    });
    const live = 'http://127.0.0.1:' + endpointPort;
    assert.equal((await ready(replay, live, '/healthz')).status, 401);
    const bearer = {Authorization: 'Bearer test-token-only'};
    const deadline = Date.now() + 10000;
    let health;
    do {
      health = JSON.parse((await request(live, '/healthz', bearer)).text);
      if (health.lastTelemetryAt) break;
      await delay(100);
    } while (Date.now() < deadline);
    assert.equal(health.replayMode, true);
    assert.equal(health.serialPort, null);
    assert(health.lastTelemetryAt);
    assert.equal((await request(live, '/httpendpoint/?id=21&F=70')).status, 401);
    const ingested = await request(live, '/httpendpoint/?id=21&F=70', bearer);
    assert.equal(ingested.status, 200);
    assert.equal(JSON.parse(ingested.text).status, 'success');
    assert.equal((await request(live, '/healthz', {Authorization: 'Bearer incorrect'})).status, 401);
    const rs = await socket('http://127.0.0.1:' + socketPort);
    const defs = await rs.event('METRICSDEF');
    assert(defs.metrics && defs.motes && defs.events);
    const nodes = await rs.event('UPDATENODES');
    assert(nodes.some(n => n._id === 20 && n.metrics.F));
    await rs.send('GETGRAPHDATA', 20, 'F', Date.now() - 3600000, Date.now() + 1000);
    const history = await rs.event('GRAPHDATAREADY');
    assert.equal(history.options.nodeId, 20);
    assert.equal(history.options.metricName, 'F');
    assert(Array.isArray(history.graphData.data));
    await rs.send('CONTROLCLICK', {nodeId: 20, nodeType: 'unknown', controlKey: 'missing', stateKey: 0});
    assert.equal((await request(live, '/healthz', bearer)).status, 200);
    assert.equal(replay.exitCode, null);
    console.log('PASS isolated gateway replay, native binding bypass, token auth, ingestion, definitions and history');
  } catch (err) {
    await delay(100);
    for (const child of children) console.error(child.output.slice(-2500));
    throw err;
  } finally {
    for (const child of children) child.kill('SIGTERM');
    await Promise.all(children.map(child => child.exitCode !== null || child.signalCode !== null ? Promise.resolve() : new Promise(resolve => child.once('exit', resolve))));
    fs.rmSync(dir, {recursive: true, force: true});
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
