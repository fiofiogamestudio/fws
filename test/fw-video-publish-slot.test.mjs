import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../skills/fw-video/scripts/check-publish-slot.mjs', import.meta.url));
const shanghai = { timeZone: 'Asia/Shanghai', weekdays: [2, 4, 7], time: '22:00' };

function profile(t, settings) {
  const dir = mkdtempSync(join(tmpdir(), 'fw-video-slot-'));
  const filename = join(dir, 'schedule.json');
  if (settings) writeFileSync(filename, JSON.stringify(settings));
  t.after(() => {
    if (settings) unlinkSync(filename);
    rmdirSync(dir);
  });
  return filename;
}

function run(filename, ...args) {
  return spawnSync(process.execPath, [script, '--profile', filename, ...args], { encoding: 'utf8' });
}

test('the entire release minute is on time, and later minutes move to the next release', t => {
  const filename = profile(t, shanghai);
  for (const [when, status, localTime, nextSlot] of [
    ['2026-11-29T21:59+08:00', 'off_slot', '2026-11-29 21:59', '2026-11-29 22:00'],
    ['2026-11-29T14:00:59.999Z', 'on_slot', '2026-11-29 22:00', '2026-11-29 22:00'],
    ['2026-11-29T22:01+08:00', 'off_slot', '2026-11-29 22:01', '2026-12-01 22:00'],
    ['2026-11-30T17:00Z', 'off_slot', '2026-12-01 01:00', '2026-12-01 22:00'],
    ['2026-12-01T23:00+08:00', 'off_slot', '2026-12-01 23:00', '2026-12-03 22:00'],
    ['2026-12-03T23:00+08:00', 'off_slot', '2026-12-03 23:00', '2026-12-06 22:00'],
  ]) {
    const actual = run(filename, '--at', when);
    assert.equal(actual.status, 0, actual.stderr);
    const parsed = JSON.parse(actual.stdout);
    assert.deepEqual([parsed.status, parsed.localTime, parsed.nextSlot], [status, localTime, nextSlot]);
    assert.equal(parsed.timeZone, 'Asia/Shanghai');
  }
  const human = run(filename, '--at', '2026-11-29T22:01+08:00', '--text');
  assert.match(human.stdout, /北京时间.*2026-11-29 22:01.*下一档.*2026-12-01 22:00/);
});

test('no profile is inactive; ambiguous dates or invalid settings fail', t => {
  const missing = profile(t);
  assert.equal(JSON.parse(run(missing).stdout).status, 'unconfigured');
  assert.match(run(missing, '--text').stdout, /尚未配置/);
  for (const when of ['2026-11-29T22:00', '2026-02-30T22:00+08:00']) {
    assert.notEqual(run(missing, '--at', when).status, 0);
  }
  assert.notEqual(run(profile(t, { ...shanghai, weekdays: [0] })).status, 0);
  assert.notEqual(run(profile(t, { ...shanghai, timeZone: 'No/Such_City' })).status, 0);
  const broken = profile(t, shanghai);
  writeFileSync(broken, '{');
  assert.notEqual(run(broken).status, 0);
});

test('the next available week is used when a DST jump skips the scheduled minute', t => {
  const filename = profile(t, { timeZone: 'America/New_York', weekdays: [7], time: '02:30' });
  const actual = run(filename, '--at', '2026-03-08T06:59Z');
  assert.equal(actual.status, 0, actual.stderr);
  assert.equal(JSON.parse(actual.stdout).nextSlotUtc, '2026-03-15T06:30:00.000Z');
});
