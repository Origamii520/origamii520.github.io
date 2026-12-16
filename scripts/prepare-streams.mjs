// Convert the five known AVC/AAC files to small, seekable ISO BMFF fragments.
// This is a build-only repack, with no transcoding and no client-side demuxer.
// Fail on a different sample layout instead of guessing its timing or offsets.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { Buffer } from "node:buffer";

const word = (buf, offset) => buf.readUInt32BE(offset);
function words(...values) {
  const buf = Buffer.alloc(values.length * 4);
  values.forEach((value, i) => buf.writeUInt32BE(value, i * 4));
  return buf;
}
function box(type, ...payload) {
  const body = Buffer.concat(payload);
  return Buffer.concat([
    words(8 + body.length),
    Buffer.from(type, "ascii"),
    body,
  ]);
}
function children(buf) {
  const boxes = {};
  for (let p = 0; p < buf.length;) {
    const name = buf.toString("ascii", p + 4, p + 8),
      size = word(buf, p);
    assert(size >= 8 && p + size <= buf.length, name);
    (boxes[name] ??= []).push(buf.subarray(p + 8, p + size));
    p += size;
  }
  return boxes;
}
function rows(table, columns) {
  const [b] = table;
  assert.equal(word(b, 0), 0);
  return Array.from({ length: word(b, 4) }, (_, r) =>
    Array.from({ length: columns }, (_, c) =>
      word(b, 8 + (columns * r + c) * 4),
    ),
  );
}
function expand(table) {
  return rows(table, 2).flatMap(([length, d]) => Array(length).fill(d));
}
function track(file, bytes) {
  const t = children(bytes);
  const m = children(t.mdia[0]),
    i = children(m.minf[0]),
    s = children(i.stbl[0]);
  const [header] = t.tkhd,
    [md] = m.mdhd,
    [description] = s.stsd;
  const video = m.hdlr[0].toString("ascii", 8, 12) === "vide";
  const id = word(header, 12),
    scale = word(md, 12),
    edit = children(t.edts[0]).elst[0];
  const skip = word(edit, 12);
  assert.equal(header[0] + md[0] + edit[0], 0);
  assert.equal(word(edit, 4), 1);
  assert.equal(word(description, 4), 1);
  assert.equal(description.toString("ascii", 12, 16), video ? "avc1" : "mp4a");
  const conf = description.indexOf("avcC");
  if (video) assert(conf > 0);
  const codec = video
    ? "avc1." + description.toString("hex", conf + 5, conf + 8)
    : "mp4a.40.2";
  const lengths = expand(s.stts),
    offsets = s.ctts ? expand(s.ctts) : null;
  const keys = video ? new Set(rows(s.stss, 1).flat()) : null;
  const runs = rows(s.stsc, 3),
    chunks = rows(s.stco, 1).flat();
  const sizes = s.stsz[0];
  assert.equal(word(sizes, 4), 0);
  assert.equal(word(sizes, 8), lengths.length);
  if (offsets) assert.equal(offsets.length, lengths.length);
  const samples = [];
  let dts = 0,
    run = 0;
  for (const [index, pos] of chunks.entries()) {
    while (runs[run + 1]?.[0] <= index + 1) run++;
    assert.equal(runs[run][2], 1);
    let p = pos;
    for (let j = 0; j < runs[run][1]; j++) {
      const q = samples.length,
        size = word(sizes, 12 + 4 * q);
      const duration = lengths[q],
        cts = offsets?.[q] ?? 0;
      const key = keys ? keys.has(q + 1) : true;
      const data = file.subarray(p, p + size);
      assert.equal(data.length, size);
      samples.push({
        duration,
        dts,
        cts,
        key,
        data,
        time: (dts + cts - skip) / scale,
      });
      p += size;
      dts += duration;
    }
  }
  assert.equal(samples.length, lengths.length);
  // The declared presentation duration may include one reordered frame.
  assert(Math.abs(dts - word(md, 16)) <= lengths.at(-1));
  // A fragment's edit list preserves the original encoder delay and B-frames.
  const entry = Buffer.from(edit);
  entry.writeUInt32BE(0, 8);
  const mediaType = video ? "vmhd" : "smhd";
  const tables = box(
    "stbl",
    box("stsd", description),
    box("stts", words(0, 0)),
    box("stsc", words(0, 0)),
    box("stsz", words(0, 0, 0)),
    box("stco", words(0, 0)),
  );
  const info = box(
    "minf",
    box(mediaType, i[mediaType][0]),
    box("dinf", i.dinf[0]),
    tables,
  );
  const init = box(
    "trak",
    box("tkhd", header),
    box("edts", box("elst", entry)),
    box("mdia", box("mdhd", md), box("hdlr", m.hdlr[0]), info),
  );
  return {
    video,
    codec,
    id,
    scale,
    samples,
    init,
    defaults: box("trex", words(0, id, 1, 0, 0, 0)),
  };
}

function fragment(index, groups) {
  const parts = groups.filter((g) => g.packets.length);
  const data = parts.map(({ packets }) =>
    Buffer.concat(packets.map((p) => p.data)),
  );
  function header(start) {
    let p = start;
    const tracks = parts.map(({ track, packets }, k) => {
      const offset = p;
      p += data[k].length;
      const entries = packets.map(({ duration, data, key, cts }) =>
        track.video
          ? words(duration, data.length, key ? 0x02000000 : 0x01010000, cts)
          : words(duration, data.length),
      );
      const run = box(
        "trun",
        words(track.video ? 0xf01 : 0x301, packets.length, offset),
        ...entries,
      );
      return box(
        "traf",
        box("tfhd", words(0x20000, track.id)),
        box("tfdt", words(0, packets[0].dts)),
        run,
      );
    });
    return box("moof", box("mfhd", words(0, index + 1)), ...tracks);
  }
  return Buffer.concat([header(header(0).length + 8), box("mdat", ...data)]);
}
function packageFilm(id) {
  const file = readFileSync("public/videos/" + id + ".mp4");
  const top = children(file),
    movie = children(top.moov[0]);
  const tracks = movie.trak.map((t) => track(file, t));
  const [video, audio] = tracks;
  assert(video.video && !audio?.video && tracks.length <= 2);
  const header = movie.mvhd[0];
  const duration = word(header, 16) / word(header, 12);
  const init = Buffer.concat([
    box("ftyp", Buffer.from("iso6"), words(1), Buffer.from("iso6mp41avc1dash")),
    box(
      "moov",
      box("mvhd", header),
      ...tracks.map((t) => t.init),
      box("mvex", ...tracks.map((t) => t.defaults)),
    ),
  ]);
  const frames = video.samples;
  const sound = audio?.samples ?? [];
  const slices = [],
    timeline = [];
  let ai = 0,
    vi = 0,
    bytes = 0,
    sequence = 0;
  while (vi < frames.length) {
    const first = frames[vi];
    // Presentation time at keyframes, decode order at continuation boundaries.
    const seconds = first.key ? first.time : first.dts / video.scale;
    const limit = vi === 0 ? 112 * 1024 : 375 * 1024;
    let size = 0,
      end = vi;
    do {
      size += frames[end].data.length;
      end++;
    } while (
      end < frames.length &&
      !frames[end].key &&
      size + frames[end].data.length < limit &&
      frames[end].time - seconds < (vi === 0 ? 2.5 : 5.5)
    );
    const cutoff =
      end === frames.length
        ? Infinity
        : frames[end].key
          ? frames[end].time
          : frames[end].dts / video.scale;
    const v = frames.slice(vi, end);
    let next = ai;
    while (next < sound.length && sound[next].time < cutoff) next++;
    const a = sound.slice(ai, next);
    bytes += v.concat(a).reduce((n, p) => n + p.data.length, 0);
    // A long response is still playable as it arrives. Interleave audio
    // with half-second video runs to bound the decoder's startup delay.
    const runs = [];
    let j = 0;
    for (let n = 0; n < v.length;) {
      let until = n + 1;
      while (
        until < v.length &&
        v[until].dts - v[n].dts < video.scale * (n === 0 ? 0.16 : 0.4)
      )
        until++;
      let k = j;
      while (
        k < a.length &&
        (until === v.length || a[k].time < v[until].dts / video.scale)
      )
        k++;
      runs.push(
        fragment(sequence++, [
          { track: video, packets: v.slice(n, until) },
          { track: audio, packets: a.slice(j, k) },
        ]),
      );
      n = until;
      j = k;
    }
    const data = Buffer.concat(runs);
    // Every keyframe can start a player, including deep links to chapters.
    slices.push(first.key ? Buffer.concat([init, data]) : data);
    timeline.push(Math.round(seconds * 1000) * (first.key ? 1 : -1));
    vi = end;
    ai = next;
  }
  assert.equal(ai, sound.length);
  assert.equal(bytes, top.mdat[0].length);
  assert.equal(timeline[0], 0);
  assert(slices[0].length < 137 * 1024);
  const sha = createHash("sha256");
  for (const b of slices) sha.update(b);
  const folder = "streams/" + id + "-" + sha.digest("hex").slice(0, 12);
  mkdirSync("public/" + folder, { recursive: true });
  slices.forEach((b, i) =>
    writeFileSync("public/" + folder + "/" + i + ".m4s", b),
  );
  console.log(
    id,
    slices.length,
    "segments,",
    slices[0].length,
    "start bytes,",
    Math.abs(timeline[1]) / 1000,
    "seconds",
  );
  return {
    path: "/" + folder + "/",
    codecs: tracks.map((t) => t.codec).join(", "),
    duration,
    timeline,
  };
}
const data = {};

for (const id of ["navigation", "tracking", "simulation", "sport", "go2-map"])
  data[id] = packageFilm(id);
mkdirSync(".local", { recursive: true });
writeFileSync(".local/streams.json", JSON.stringify(data));
