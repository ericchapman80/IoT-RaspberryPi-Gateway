// Data-format and native API compatibility without production files or hardware.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {once} = require('events');
const Datastore = require('nedb');
const {SerialPort, SerialPortMock, ReadlineParser} = require('serialport');
const xml = require('xml2js');
const call = (obj, method, ...args) => new Promise((resolve, reject) => obj[method](...args, (err, result) => err ? reject(err) : resolve(result)));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chap-datastore-fixture-'));
  try {
    const file = path.join(dir, 'legacy.db');
    const timestamp = 1609459200000;
    // NeDB 1.x append-only JSON, date serialization, and deletion markers.
    fs.writeFileSync(file, [
      {_id: 20, label: 'Fixture weather', updated: {$$date: timestamp}, metrics: {F: {value: '72.4'}}, settings: {fixture: true}},
      {_id: 21, label: 'Deleted fixture'},
      {_id: 21, $$deleted: true}
    ].map(row => JSON.stringify(row)).join('\n') + '\n');
    const db = new Datastore({filename: file});
    await call(db, 'loadDatabase');
    const node = await call(db, 'findOne', {_id: 20});
    assert.equal(node.updated.getTime(), timestamp);
    assert.equal(node.metrics.F.value, '72.4');
    assert.equal(node.settings.fixture, true);
    assert.equal(await call(db, 'findOne', {_id: 21}), null);
    await call(db, 'update', {_id: 20}, {$set: {label: 'Updated fixture'}}, {});
    const compacted = once(db, 'compaction.done');
    db.persistence.compactDatafile();
    await compacted;
    // Compaction must retain the legacy JSON-line/date representation.
    const serialized = fs.readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
    const stored = serialized.find(row => row._id === 20);
    assert.equal(stored.updated.$$date, timestamp);
    assert.equal(stored.settings.fixture, true);
    const reopened = new Datastore({filename: file});
    await call(reopened, 'loadDatabase');
    assert.equal((await call(reopened, 'findOne', {_id: 20})).label, 'Updated fixture');
    console.log('PASS legacy datastore date/settings/deletion and compaction/reopen compatibility');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }

  assert.equal(typeof SerialPort.list, 'function'); // Loads this host's native binding.
  const device = '/dev/CHAP-FIXTURE-ONLY';
  SerialPortMock.binding.createPort(device, {echo: true, record: true});
  const port = new SerialPortMock({path: device, baudRate: 115200, autoOpen: false});
  try {
    await call(port, 'open');
    const parser = port.pipe(new ReadlineParser());
    const line = once(parser, 'data');
    port.write('[20] F:72.4\n');
    assert.equal((await line)[0], '[20] F:72.4');
    console.log('PASS native module load, modern serial options and mock newline framing');
  } finally { if (port.isOpen) await call(port, 'close'); }

  const parsed = await xml.parseStringPromise('<settings><client ip="192.0.2.1"/><server latency="12"/></settings>');
  assert.equal(parsed.settings.client[0].$.ip, '192.0.2.1');
  assert.equal(parsed.settings.server[0].$.latency, '12');
  console.log('PASS patched XML parser retains legacy speed-test attribute/array shape');
})().catch(err => {console.error(err); process.exitCode = 1;});
