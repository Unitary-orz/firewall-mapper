import test from "node:test";
import assert from "node:assert/strict";
import { generateSharePassword } from "./sharePassword";

test("随机访问密码始终为六位数字", () => {
  for (let i = 0; i < 1000; i++) {
    assert.match(generateSharePassword(), /^[1-9][0-9]{5}$/);
  }
});