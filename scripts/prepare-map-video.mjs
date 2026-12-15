import {
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// The publishing connector accepts small Git objects. Reconstruct one
// fast-start MP4 at build time so the browser can make ordinary range requests.
const root = fileURLToPath(new URL("../", import.meta.url));
const directory = join(root, "media", "go2-map");
const dest = join(root, "public", "videos", "go2-map.mp4");
const expected =
  "2ef61346467b5167d9ad9cda4e64d8d37ce83755e5a2d1e8362d2bbb2ba63c38";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const names = readdirSync(directory)
  .filter((name) => /^\d+\.part$/.test(name))
  .sort();
const video = Buffer.concat(
  names.map((name) => readFileSync(join(directory, name))),
);
if (hash(video) !== expected)
  throw new Error(
    "Go2 video checksum mismatch. Verify media/go2-map before building.",
  );
mkdirSync(join(root, "public", "videos"), { recursive: true });
if (!existsSync(dest) || hash(readFileSync(dest)) !== expected)
  writeFileSync(dest, video);
