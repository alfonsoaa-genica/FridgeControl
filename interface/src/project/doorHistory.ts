export type DoorEventType = 0 | 1 | 2 | 3 | 4;

export interface DoorEvent {
  timestamp: number;
  type: DoorEventType;
}

export interface DoorHistoryStatus {
  now_ms: number;
  live: boolean;
  door_closed: boolean | null;
}

export const DOOR_BUCKET_MS = 10000;
export const DOOR_BUCKETS = 8640;
const MAX_GAP_MS = 150000;

export function parseDoorRecords(segments: string[]): DoorEvent[] {
  const result: DoorEvent[] = [];
  const types: Record<string, DoorEventType> = {
    unknown: 0, closed: 1, open: 2, warning: 3, attention: 4,
  };
  for (const segment of segments) {
    if (segment.length > 32768 || (segment.length > 0 && !segment.endsWith('\n'))) {
      throw new Error('Invalid door history segment');
    }
    for (const line of segment.split('\n')) {
      if (!line) {continue;}
      const record: unknown = JSON.parse(line);
      if (!record || typeof record !== 'object' || !('ts' in record) || !('type' in record) ||
          typeof record.ts !== 'number' || !Number.isSafeInteger(record.ts) ||
          typeof record.type !== 'string' || !Object.prototype.hasOwnProperty.call(types, record.type)) {
        throw new Error('Invalid door history record');
      }
      const timestamp = record.ts;
      const type = types[record.type];
      if (timestamp < 1577836800000 ||
          (result.length && timestamp < result[result.length - 1].timestamp)) {
        throw new Error('Invalid door history record');
      }
      result.push({ timestamp, type });
    }
  }
  return result;
}

export function calculateDoorHistory(events: DoorEvent[], status: DoorHistoryStatus) {
  const end = status.now_ms;
  const start = end - DOOR_BUCKETS * DOOR_BUCKET_MS;
  const open = new Float64Array(DOOR_BUCKETS);
  const known = new Float64Array(DOOR_BUCKETS);
  let state: -1 | 0 | 1 = -1;
  let lastTime: number | null = null;
  let warningTime: number | null = null;
  let attended = false;
  let attendedCount = 0;
  let attentionMs = 0;
  let unattended = 0;
  let incomplete = 0;
  let warnings = 0;
  const markers: DoorEvent[] = [];

  const gap = (at: number) => {
    if (warningTime !== null && !attended && at >= start && at <= end) {incomplete++;}
    warningTime = null;
    attended = false;
    state = -1;
  };
  const addInterval = (from: number, to: number) => {
    if (to - from > MAX_GAP_MS) {gap(from);}
    let cursor = Math.max(start, from);
    const limit = Math.min(end, to);
    if (state < 0 || cursor >= limit) {return;}
    while (cursor < limit) {
      const bucket = Math.floor((cursor - start) / DOOR_BUCKET_MS);
      const next = Math.min(limit, start + (bucket + 1) * DOOR_BUCKET_MS);
      known[bucket] += next - cursor;
      if (state === 1) {open[bucket] += next - cursor;}
      cursor = next;
    }
  };

  for (const event of events) {
    if (event.timestamp > end + 2000) {throw new Error('Door history is ahead of the device clock');}
    if (event.timestamp > end) {break;}
    if (lastTime !== null) {addInterval(lastTime, event.timestamp);}
    lastTime = event.timestamp;
    switch (event.type) {
      case 0:
        gap(event.timestamp);
        break;
      case 1:
        if (state === 1 && warningTime !== null && !attended && event.timestamp >= start) {unattended++;}
        state = 0;
        warningTime = null;
        attended = false;
        break;
      case 2:
        if (state !== 1) {
          warningTime = null;
          attended = false;
        }
        state = 1;
        break;
      case 3:
        if (event.timestamp >= start) {
          warnings++;
          markers.push(event);
        }
        if (state === 1) {
          warningTime = event.timestamp;
          attended = false;
        }
        break;
      case 4:
        if (event.timestamp >= start) {markers.push(event);}
        if (warningTime !== null && !attended && state === 1) {
          if (event.timestamp >= start) {
            attendedCount++;
            attentionMs += event.timestamp - warningTime;
          }
          attended = true;
        }
        break;
    }
  }
  if (lastTime !== null && status.live &&
      ((state === 0 && status.door_closed) || (state === 1 && status.door_closed === false))) {
    addInterval(lastTime, end);
  } else if (warningTime !== null && !attended && !status.live) {
    gap(lastTime ?? end);
  }
  return {
    start,
    open,
    known,
    openMs: open.reduce((sum, value) => sum + value, 0),
    knownMs: known.reduce((sum, value) => sum + value, 0),
    warnings,
    attendedCount,
    averageAttentionMs: attendedCount ? attentionMs / attendedCount : null,
    unattended,
    incomplete,
    pending: warningTime !== null && !attended && status.live ? 1 : 0,
    markers: markers.slice(-8).reverse(),
  };
}
