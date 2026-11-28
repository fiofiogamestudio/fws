import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const minute = 60_000;
const defaultProfile = join(homedir(), '.fws', 'fw-video', 'publishing-schedule.json');

function requestedTime(value) {
  if (value === undefined) return new Date();
  const date = new Date(value);
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  const calendarDay = match && new Date(match[1] + 'T00:00:00Z');
  if (!match || !Number.isFinite(+date) || !Number.isFinite(+calendarDay) ||
      calendarDay.toISOString().slice(0, 10) !== match[1]) {
    throw new Error('--at 需要有效日期和明确时区，例如 2026-11-29T22:00:00+08:00 或 2026-11-29T14:00Z。');
  }
  return date;
}

function checkSlot(filename, at) {
  let raw;
  try {
    raw = readFileSync(filename, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { status: 'unconfigured', localTime: null, nextSlot: null };
    throw error;
  }
  const { timeZone, weekdays, time } = JSON.parse(raw.replace(/^\uFEFF/, ''));
  if (typeof timeZone !== 'string' || !timeZone.trim() ||
      !Array.isArray(weekdays) || !weekdays.length ||
      !weekdays.every(day => Number.isInteger(day) && day >= 1 && day <= 7) ||
      typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error('排期需要有效的 timeZone、weekdays（1=周一，7=周日）及 time（HH:mm）。');
  }
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const start = Math.floor(at.getTime() / minute) * minute;
  const localTime = clock.format(start);
  // Scan actual instants. A nonexistent wall-clock minute at a DST jump is skipped.
  for (let stamp = start; stamp < start + 15 * 24 * 60 * minute; stamp += minute) {
    const wall = clock.format(stamp);
    if (wall.slice(-5) !== time) continue;
    const day = new Date(wall.slice(0, 10) + 'T00:00:00Z').getUTCDay() || 7;
    if (weekdays.includes(day)) {
      return { status: stamp === start ? 'on_slot' : 'off_slot',
        timeZone, weekdays, time, localTime, nextSlot: wall, nextSlotUtc: new Date(stamp).toISOString() };
    }
  }
  throw new Error('没有找到下一次有效的发布时段，请检查配置。');
}

function asText(result) {
  if (result.status === 'unconfigured') return '尚未配置发布排期。';
  const zone = result.timeZone === 'Asia/Shanghai' ? '北京时间' : result.timeZone;
  if (result.status === 'on_slot') return `${zone} ${result.localTime} 正好在约定的发布时段。`;
  const labels = ['一', '二', '三', '四', '五', '六', '日'];
  const regularDays = result.weekdays.map(day => '周' + labels[day - 1]).join('、');
  return `${zone} ${result.localTime} 在约定时段之外，下一档是 ${result.nextSlot}（${zone}）。你的排期是${regularDays} ${result.time}。`;
}

try {
  const { values } = parseArgs({ options: {
    at: { type: 'string' }, profile: { type: 'string' }, text: { type: 'boolean' },
  } });
  if (values.profile === '') throw new Error('--profile 需要排期文件路径。');
  const result = checkSlot(values.profile ?? defaultProfile, requestedTime(values.at));
  console.log(values.text ? asText(result) : JSON.stringify(result));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
