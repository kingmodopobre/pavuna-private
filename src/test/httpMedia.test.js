import assert from "node:assert/strict";
import { test, mock } from "node:test";
import https from "node:https";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { isPublicAddress, parsePublicURL, readLimitedBody, safeRequest } from "../services/httpMedia.js";

test("media requests reject internal, mapped, special-use and non-HTTPS addresses", () => {
  for (const address of ["127.0.0.1", "10.1.1.1", "172.16.1.1", "192.168.1.1", "169.254.169.254", "100.64.1.1", "0.0.0.0", "224.0.0.1", "::1", "fe80::1", "fc00::1", "::ffff:127.0.0.1", "2001:db8::1", "2002:7f00:1::", "3fff::1"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  for (const address of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) assert.equal(isPublicAddress(address), true);
  for (const url of ["http://example.com/x", "file:///x", "https://localhost/x", "https://127.1/x", "https://2130706433/x", "https://[::1]/x", "https://x:y@example.com/x", "https://example.com:444/x"]) assert.throws(() => parsePublicURL(url), undefined, url);
});

test("DNS answers are checked before connecting, including mixed public/private answers", async () => {
  for (const addresses of [[{ address: "127.0.0.1", family: 4 }], [{ address: "8.8.8.8", family: 4 }, { address: "10.0.0.1", family: 4 }]]) {
    await assert.rejects(safeRequest("https://example.com/file", { resolve: async () => addresses }), /UNSAFE_URL/);
  }
});

test("redirects are validated, connection pins DNS, and tokens never follow media redirects", async (t) => {
  const observed = [];
  const requests = mock.method(https, "request", (url, options, callback) => {
    observed.push({ url: url.href, options });
    options.lookup(url.hostname, {}, (error, address, family) => {
      assert.equal(error, null); assert.equal(address, "8.8.8.8"); assert.equal(family, 4);
    });
    const handle = new EventEmitter();
    handle.end = () => {
      const response = Readable.from([Buffer.from("data")]);
      response.statusCode = observed.length === 1 ? 302 : 200;
      response.headers = observed.length === 1 ? { location: "https://cdn.example.com/video.mp4" } : {};
      queueMicrotask(() => callback(response));
    };
    return handle;
  });
  t.after(() => requests.mock.restore());
  const response = await safeRequest("https://api.example.com/download", {
    headers: { Authorization: "Bearer test-only-secret" }, authorizationOrigin: "https://api.example.com",
    resolve: async () => [{ address: "8.8.8.8", family: 4 }],
  });
  response.body.destroy();
  assert.equal(observed[0].options.headers.Authorization, "Bearer test-only-secret");
  assert.equal(observed[1].options.headers.Authorization, undefined);
});

test("body limits apply even without content-length", async () => {
  await assert.rejects(readLimitedBody({ headers: {}, body: Readable.from([Buffer.alloc(10), Buffer.alloc(10)]) }, 15), /SIZE_LIMIT/);
  await assert.rejects(readLimitedBody({ headers: { "content-length": "100" }, body: Readable.from([]) }, 10), /SIZE_LIMIT/);
});

test("a metadata endpoint can forbid redirects to another origin before credentials leave its host", async (t) => {
  let requests = 0;
  const mocked = mock.method(https, "request", (_url, _options, callback) => {
    requests++;
    const handle = new EventEmitter();
    handle.end = () => {
      const response = Readable.from([]); response.statusCode = 302; response.headers = { location: "https://elsewhere.example/path?client_id=test-only" };
      queueMicrotask(() => callback(response));
    };
    return handle;
  });
  t.after(() => mocked.mock.restore());
  await assert.rejects(safeRequest("https://api.jamendo.com/v3.0/tracks/?client_id=test-only", {
    allowedOrigins: ["https://api.jamendo.com"], resolve: async () => [{ address: "8.8.8.8", family: 4 }],
  }), /UNSAFE_REDIRECT_ORIGIN/);
  assert.equal(requests, 1);
});
