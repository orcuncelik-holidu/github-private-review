// Reads the current key/value pairs of a LevelDB directory, such as the one where
// Chrome keeps an extension's chrome.storage.local. Read-only, no dependencies.
// Formats: https://github.com/google/leveldb/blob/main/doc/log_format.md and
// https://github.com/google/leveldb/blob/main/doc/table_format.md
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const BLOCK = 32768;
const TABLE_MAGIC = 0xdb4775248b80fb57n;

function varint(buf, pos) {
  let result = 0;
  let shift = 0;
  for (;;) {
    const byte = buf[pos++];
    result += (byte & 0x7f) * 2 ** shift;
    if (byte < 0x80) return [result, pos];
    shift += 7;
  }
}

// Snappy block format: https://github.com/google/snappy/blob/main/format_description.txt
export function snappyDecompress(buf) {
  let [length, pos] = varint(buf, 0);
  const out = Buffer.alloc(length);
  let at = 0;
  while (pos < buf.length) {
    const tag = buf[pos++];
    if ((tag & 3) === 0) {
      let len = (tag >> 2) + 1;
      if (len > 60) {
        const bytes = len - 60;
        len = buf.readUIntLE(pos, bytes) + 1;
        pos += bytes;
      }
      buf.copy(out, at, pos, pos + len);
      at += len;
      pos += len;
      continue;
    }
    let len;
    let offset;
    if ((tag & 3) === 1) {
      len = ((tag >> 2) & 7) + 4;
      offset = ((tag >> 5) << 8) | buf[pos++];
    } else if ((tag & 3) === 2) {
      len = (tag >> 2) + 1;
      offset = buf.readUInt16LE(pos);
      pos += 2;
    } else {
      len = (tag >> 2) + 1;
      offset = buf.readUInt32LE(pos);
      pos += 4;
    }
    // Copies may overlap their own output, so copy byte by byte.
    for (let i = 0; i < len; i++, at++) out[at] = out[at - offset];
  }
  return out;
}

// Write-ahead log: records in 32 KiB blocks, each a write batch of puts and deletes.
function* logEntries(buf) {
  let pending = null;
  let pos = 0;
  while (pos + 7 <= buf.length) {
    if (BLOCK - (pos % BLOCK) < 7) {
      pos += BLOCK - (pos % BLOCK);
      continue;
    }
    const length = buf.readUInt16LE(pos + 4);
    const type = buf[pos + 6];
    const chunk = buf.subarray(pos + 7, pos + 7 + length);
    pos += 7 + length;
    if (type === 0 || chunk.length < length) break; // zero padding, or a write in progress
    if (type === 2) pending = [chunk];
    else if (type === 3) pending?.push(chunk);
    else if (type === 1 || (type === 4 && pending)) {
      yield* batchEntries(type === 1 ? chunk : Buffer.concat([...pending, chunk]));
      pending = null;
    }
  }
}

function* batchEntries(batch) {
  let sequence = batch.readBigUInt64LE(0);
  const count = batch.readUInt32LE(8);
  let pos = 12;
  for (let i = 0; i < count; i++, sequence++) {
    const deleted = batch[pos++] === 0;
    let length;
    [length, pos] = varint(batch, pos);
    const key = batch.subarray(pos, pos += length).toString();
    let value = null;
    if (!deleted) {
      [length, pos] = varint(batch, pos);
      value = batch.subarray(pos, pos += length).toString();
    }
    yield {key, sequence, value};
  }
}

// Sorted table (.ldb): data blocks found through the index block in the footer.
// A block handle (offset and size as varints) sits in `handles` at `pos`; the block
// itself is in the table file, followed by a compression byte (1 is snappy).
function readBlock(file, handles, pos) {
  let offset;
  let size;
  [offset, pos] = varint(handles, pos);
  [size, pos] = varint(handles, pos);
  const raw = file.subarray(offset, offset + size);
  return [file[offset + size] === 1 ? snappyDecompress(raw) : raw, pos];
}

function* blockEntries(block) {
  const restarts = block.readUInt32LE(block.length - 4);
  const end = block.length - 4 - restarts * 4;
  let key = Buffer.alloc(0);
  let pos = 0;
  while (pos < end) {
    let shared;
    let unshared;
    let length;
    [shared, pos] = varint(block, pos);
    [unshared, pos] = varint(block, pos);
    [length, pos] = varint(block, pos);
    key = Buffer.concat([key.subarray(0, shared), block.subarray(pos, pos += unshared)]);
    yield [key, block.subarray(pos, pos += length)];
  }
}

function* tableEntries(buf) {
  const footer = buf.length - 48;
  if (buf.readBigUInt64LE(buf.length - 8) !== TABLE_MAGIC) throw new Error('not a LevelDB table');
  const [, afterMetaindex] = readBlock(buf, buf, footer); // skip the metaindex handle
  const [index] = readBlock(buf, buf, afterMetaindex);
  for (const [, handle] of blockEntries(index)) {
    const [data] = readBlock(buf, handle, 0);
    for (const [internalKey, value] of blockEntries(data)) {
      // An internal key ends with 8 bytes: sequence << 8 | type (1 put, 0 delete).
      const tail = internalKey.readBigUInt64LE(internalKey.length - 8);
      yield {
        key: internalKey.subarray(0, -8).toString(),
        sequence: tail >> 8n,
        value: (tail & 0xffn) === 1n ? value.toString() : null,
      };
    }
  }
}

// Returns a Map of every live key to its value, taking the newest write of each key
// across the log and all tables.
export function readLevelDb(dir) {
  const newest = new Map();
  for (const name of readdirSync(dir)) {
    const reader = name.endsWith('.log') ? logEntries : name.endsWith('.ldb') || name.endsWith('.sst') ? tableEntries : null;
    if (!reader) continue;
    for (const entry of reader(readFileSync(join(dir, name)))) {
      if (!newest.has(entry.key) || newest.get(entry.key).sequence < entry.sequence) newest.set(entry.key, entry);
    }
  }
  return new Map([...newest].filter(([, entry]) => entry.value !== null).map(([key, entry]) => [key, entry.value]));
}
