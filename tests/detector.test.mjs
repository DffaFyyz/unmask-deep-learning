import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import { test } from "node:test";
import { requestReducer } from "../src/features/detector/detector-state.ts";
import {
  containImage,
  mapSourceRect,
} from "../src/features/detector/image-geometry.ts";
import {
  detectImageType,
  maxImageBytes,
  prepareUpload,
  validateImage,
} from "../src/features/detector/image-validation.ts";

test("projects landscape coordinates through vertical letterboxing", () => {
  const image = containImage(
    { width: 720, height: 480 },
    { width: 600, height: 500 },
  );
  assert.deepEqual(image, {
    x: 0,
    y: 50,
    width: 600,
    height: 400,
    scale: 5 / 6,
  });
  assert.deepEqual(
    mapSourceRect({ x: 360, y: 60, width: 180, height: 240 }, image),
    { x: 300, y: 100, width: 150, height: 200 },
  );
});

test("keeps off-center portrait detection and crop aligned across responsive sizes", () => {
  const source = { width: 480, height: 640 };
  const box = { x: 80, y: 152, width: 200, height: 280 };
  const crop = { x: 20, y: 124, width: 328, height: 328 };
  const desktop = containImage(source, { width: 560, height: 320 });
  const mobile = containImage(source, { width: 280, height: 160 });
  assert.deepEqual(mapSourceRect(box, desktop), {
    x: 200,
    y: 76,
    width: 100,
    height: 140,
  });
  assert.deepEqual(mapSourceRect(crop, desktop), {
    x: 170,
    y: 62,
    width: 164,
    height: 164,
  });
  assert.deepEqual(mapSourceRect(crop, mobile), {
    x: 85,
    y: 31,
    width: 82,
    height: 82,
  });
});

const jpeg = new Uint8Array([255, 216, 255]);
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const webp = Buffer.from("RIFF0000WEBP");
const upload = (bytes, type = "") => new File([bytes], "photo", { type });

function stubImage(t, image) {
  Object.defineProperty(globalThis, "Image", {
    value: image,
    configurable: true,
  });
  t.after(() => Reflect.deleteProperty(globalThis, "Image"));
}

test("identifies supported formats from bytes and rejects misleading MIME types", async () => {
  assert.equal(detectImageType(jpeg), "image/jpeg");
  assert.equal(detectImageType(png), "image/png");
  assert.equal(detectImageType(webp), "image/webp");
  assert.equal(detectImageType(Buffer.from("GIF89a")), null);
  assert.equal(
    await validateImage(upload(webp, "application/octet-stream")),
    "image/webp",
  );
  await assert.rejects(
    validateImage(upload(png, "image/jpeg")),
    /Choose a valid/,
  );
  await assert.rejects(
    validateImage(upload("bad", "image/png")),
    /Choose a valid/,
  );
});

test("enforces file size including the exact 10 MB boundary", async () => {
  await assert.rejects(validateImage(upload("")), /empty/);
  const bytes = new Uint8Array(maxImageBytes);
  bytes.set(jpeg);
  assert.equal(await validateImage(upload(bytes)), "image/jpeg");
  await assert.rejects(
    validateImage(new File([bytes, "x"], "photo")),
    /exceeds 10 MB/,
  );
});

test("rejects animated PNG and WebP chunks", async () => {
  const apng = new File(
    [png, new Uint8Array([0, 0, 0, 8]), "acTL", new Uint8Array(12)],
    "animated.png",
  );
  const animatedWebP = new File(
    [webp, "ANIM", new Uint8Array([6, 0, 0, 0]), new Uint8Array(6)],
    "animated.webp",
  );
  await assert.rejects(validateImage(apng), /still image/);
  await assert.rejects(validateImage(animatedWebP), /still image/);
});

test("requires successful decoding and releases object URLs on decode failure", async (t) => {
  let url;
  const createObjectURL = URL.createObjectURL;
  t.mock.method(URL, "createObjectURL", (blob) => {
    url = createObjectURL(blob);
    return url;
  });
  stubImage(
    t,
    class {
      decode() {
        return Promise.reject(new Error("Corrupt pixels"));
      }
    },
  );
  await assert.rejects(
    prepareUpload(upload(jpeg), new AbortController().signal),
    /could not be decoded/,
  );
  assert.ok(url);
  assert.equal(resolveObjectURL(url), undefined);
});

test("keeps the decoded preview URL alive for the selected image", async (t) => {
  stubImage(
    t,
    class {
      naturalWidth = 320;
      naturalHeight = 640;

      async decode() {}
    },
  );
  const prepared = await prepareUpload(
    upload(jpeg),
    new AbortController().signal,
  );
  t.after(() => URL.revokeObjectURL(prepared.url));
  assert.deepEqual(prepared.dimensions, { width: 320, height: 640 });
  assert.equal(resolveObjectURL(prepared.url)?.type, "image/jpeg");
});

test("a cancelled decode releases its temporary URL", async (t) => {
  let endDecode;
  let started;
  const decoding = new Promise((resolve) => {
    started = resolve;
  });
  stubImage(
    t,
    class {
      decode() {
        started(this.src);
        return new Promise((_, reject) => {
          endDecode = reject;
        });
      }
      removeAttribute() {
        endDecode(new Error("source removed"));
      }
    },
  );
  const controller = new AbortController();
  const pending = prepareUpload(upload(jpeg), controller.signal);
  const url = await decoding;
  assert.ok(resolveObjectURL(url));
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(resolveObjectURL(url), undefined);
});

test("ignores duplicate starts and rejects stale responses after cancellation", () => {
  const ready = { status: "ready" };
  const first = requestReducer(ready, { type: "start", id: 1 });
  assert.deepEqual(first, { status: "processing", id: 1 });
  assert.equal(requestReducer(first, { type: "start", id: 2 }), first);
  const reset = requestReducer(first, { type: "reset" });
  assert.deepEqual(reset, ready);
  const next = requestReducer(reset, { type: "start", id: 2 });
  assert.equal(
    requestReducer(next, { type: "failure", id: 1, code: "failed" }),
    next,
  );
  const result = { simulated: true };
  const complete = requestReducer(next, { type: "success", id: 2, result });
  assert.deepEqual(complete, { status: "complete", id: 2, result });
  assert.deepEqual(requestReducer(complete, { type: "reset" }), ready);
});

test("allows retry after a request failure", () => {
  const error = requestReducer(
    { status: "processing", id: 4 },
    { type: "failure", id: 4, code: "timeout" },
  );
  assert.deepEqual(error, { status: "error", code: "timeout" });
  assert.deepEqual(requestReducer(error, { type: "start", id: 5 }), {
    status: "processing",
    id: 5,
  });
});
