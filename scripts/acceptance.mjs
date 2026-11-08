import assert from "node:assert/strict";
import { seed } from "../lib/content.ts";
const base = "http://127.0.0.1:5173";
assert.equal((await fetch(base)).status, 200);
assert.equal((await fetch(base + "/api/library")).status, 401);
const login = await fetch(base + "/signin-with-chatgpt?return_to=/", { redirect: "manual" });
const cookie = login.headers.get("set-cookie").split(";")[0];
const headers = { Cookie: cookie, Origin: base, "Content-Type": "application/json" };
const post = async (data) => {
  const r = await fetch(base + "/api/library", {
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  return [r.status, await r.json()];
};
let a = {
  ...seed,
  slug: "acceptance-" + Date.now(),
  title: "Local acceptance test",
  status: "draft",
};
let [status, row] = await post(a);
assert.equal(status, 200, JSON.stringify(row));
a = { ...a, ...row };
assert.equal((await post({ ...a, status: "published", reviewConfirmed: true }))[0], 400);
[status, row] = await post({ ...a, status: "review" });
assert.equal(status, 200, JSON.stringify(row));
const stale = a;
a = { ...a, ...row };
assert.equal((await post({ ...stale, status: "draft" }))[0], 409);
[status, row] = await post({ ...a, status: "published", reviewConfirmed: true });
assert.equal(status, 200, JSON.stringify(row));
a = { ...a, ...row };
assert.equal((await fetch(base + "/topic/" + a.slug, { headers: { Cookie: cookie } })).status, 200);
const revisions = await (
  await fetch(base + "/api/revisions?id=" + a.id, { headers: { Cookie: cookie } })
).json();
assert.equal(revisions.length, 3);
assert.equal(
  (
    await fetch(base + "/api/library", {
      method: "POST",
      headers: { ...headers, Origin: "https://wrong.example" },
      body: JSON.stringify(a),
    })
  ).status,
  403,
);
const p = { slug: a.slug, bookmarked: true, completed: true, score: 67 };
assert.equal(
  (await fetch(base + "/api/progress", { method: "POST", headers, body: JSON.stringify(p) }))
    .status,
  200,
);
const progress = await (
  await fetch(base + "/api/progress", { headers: { Cookie: cookie } })
).json();
assert(progress.some((x) => x.slug === a.slug && x.bookmarked && x.score === 67));
const f = new FormData();
f.set(
  "file",
  new File(
    [
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7R0AAAAASUVORK5CYII=",
        "base64",
      ),
    ],
    "test.png",
    { type: "image/png" },
  ),
);
f.set("subject", "ENT");
f.set("topic", "Local acceptance");
const upload = await fetch(base + "/api/sources", {
  method: "POST",
  headers: { Cookie: cookie, Origin: base },
  body: f,
});
const source = await upload.json();
assert.equal(upload.status, 200, JSON.stringify(source));
assert.equal(
  (await fetch(base + "/api/sources?id=" + source.id, { headers: { Cookie: cookie } })).status,
  200,
);
assert.equal((await fetch(base + "/api/sources?id=" + source.id)).status, 401);
console.log(
  "13 integration checks passed: page, auth, save, review gate, version conflict, publishing, permalink, revisions, origin, progress, upload, download, private access.",
);
