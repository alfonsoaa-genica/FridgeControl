const assert = require('node:assert/strict');
const { calculateDoorHistory, parseDoorRecords, DOOR_BUCKETS } = require(process.argv[2]);

const now = 1760000000000;
const event = (offset, type) => ({ timestamp: now + offset, type });
const status = (live, closed) => ({ now_ms: now, live, door_closed: closed });

{
  const history = calculateDoorHistory([
    event(-25000, 2), event(-13000, 1), event(-8000, 2), event(-3000, 1),
  ], status(true, true));
  assert.equal(history.openMs, 17000);
  assert.equal(history.knownMs, 25000);
  assert.equal(history.open[DOOR_BUCKETS - 3], 5000);
  assert.equal(history.open[DOOR_BUCKETS - 2], 7000);
  assert.equal(history.open[DOOR_BUCKETS - 1], 5000);
}

{
  const history = calculateDoorHistory([
    event(-90000, 2), event(-80000, 3), event(-60000, 2),
    event(-50000, 4), event(-45000, 4), event(-40000, 1),
    event(-30000, 2), event(-20000, 3), event(-10000, 1),
  ], status(true, true));
  assert.equal(history.warnings, 2);
  assert.equal(history.attendedCount, 1);
  assert.equal(history.averageAttentionMs, 30000);
  assert.equal(history.unattended, 1);
  assert.equal(history.pending, 0);
}

{
  const history = calculateDoorHistory([
    event(-120000, 2), event(-110000, 3), event(-100000, 0),
    event(-50000, 2), event(-40000, 3),
  ], status(true, false));
  assert.equal(history.incomplete, 1);
  assert.equal(history.pending, 1);
  assert.equal(history.knownMs, 70000);
  assert.equal(history.openMs, 70000);
}

{
  const history = calculateDoorHistory([
    event(-400000, 2), event(-200000, 4), event(-10000, 1),
  ], status(true, true));
  assert.equal(history.knownMs, 10000);
  assert.equal(history.attendedCount, 0);
}

{
  const start = now - 86400000;
  const history = calculateDoorHistory([
    { timestamp: start - 5000, type: 2 },
    { timestamp: start + 5000, type: 1 },
  ], status(false, null));
  assert.equal(history.openMs, 5000);
  assert.equal(history.knownMs, 5000);
}

{
  const json = `{"ts":${now - 1000},"type":"open"}\n`;
  assert.deepEqual(parseDoorRecords([json, `{"ts":${now},"type":"warning"}\n`]), [
    event(-1000, 2), event(0, 3),
  ]);
  assert.throws(() => parseDoorRecords([json.slice(0, -1)]));
  assert.throws(() => parseDoorRecords([`{"ts":${now},"type":"missing"}\n`]));
  assert.throws(() => parseDoorRecords([`{"ts":${now},"type":"open"}\n${json}`]));
}
