import test from "node:test";
import assert from "node:assert/strict";
import { generateSharePassword, SHARE_PASSWORD_LENGTH } from "./sharePassword";

test("随机访问密码为 10 位且同时含数字和字母", () => {
  for (let i = 0; i < 1000; i++) {
    const pw = generateSharePassword();
    assert.equal(pw.length, SHARE_PASSWORD_LENGTH);
    assert.match(pw, /^[2-9A-HJ-NP-Za-km-z]+$/);
    assert.match(pw, /[2-9]/, `缺少数字：${pw}`);
    assert.match(pw, /[A-HJ-NP-Za-km-z]/, `缺少字母：${pw}`);
  }
});
