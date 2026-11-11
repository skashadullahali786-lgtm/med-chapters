// Reader passwords: hashing, verification, rules, email normalising and code hashing.
import assert from "node:assert/strict";

const {
  hashPassword,
  verifyPassword,
  passwordProblem,
  normalEmail,
  newCode,
  codeHash,
  sameHash,
} = await import("../lib/passwords.ts");

const stored = await hashPassword("neetpg2026");
assert.match(stored, /^pbkdf2-sha256\$100000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
assert.notEqual(stored, await hashPassword("neetpg2026"), "each hash has its own salt");
assert.equal(await verifyPassword("neetpg2026", stored), true);
assert.equal(await verifyPassword("neetpg2027", stored), false);
assert.equal(await verifyPassword("neetpg2026", null), false);
assert.equal(await verifyPassword("neetpg2026", "plain-text"), false);

assert.equal(passwordProblem("short1"), "Use at least 8 characters.");
assert.match(passwordProblem("onlyletters"), /letter and one number/);
assert.match(passwordProblem("12345678"), /letter and one number/);
assert.equal(passwordProblem("goodpass1"), null);

assert.equal(normalEmail("  Dr.Ali@Gmail.COM "), "dr.ali@gmail.com");
assert.equal(normalEmail("not-an-email"), null);
assert.equal(normalEmail("a@b"), null);

for (let index = 0; index < 50; index++) assert.match(newCode(), /^\d{6}$/);
const hash = await codeHash("s".repeat(40), "a@b.com", "123456");
assert.equal(sameHash(hash, await codeHash("s".repeat(40), "a@b.com", "123456")), true);
assert.equal(sameHash(hash, await codeHash("s".repeat(40), "a@b.com", "123457")), false);
assert.equal(sameHash(hash, await codeHash("s".repeat(40), "c@d.com", "123456")), false);
assert.equal(sameHash(null, hash), false);

console.log("Reader passwords: hashing, rules, emails and codes passed.");
