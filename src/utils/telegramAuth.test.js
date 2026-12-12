import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyTelegramInitData } from "./telegramAuth.js";
function buildSignedInitData(fields, botToken) {
  const entries = Object.entries(fields).sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  const params = new URLSearchParams(fields);
  params.set("hash", hash);
  return params.toString();
}
test("verifyTelegramInitData accepts validly signed payload and parses user", () => {
  const token = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
  const now = 17968e5;
  const initData = buildSignedInitData(
    {
      auth_date: String(now - 60),
      query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
      user: JSON.stringify({ id: 987654321, first_name: "Sophea", username: "sophea_kh" })
    },
    token
  );
  const result = verifyTelegramInitData(initData, token, 86400, now);
  assert.equal(result.valid, true);
  assert.equal(result.user?.id, 987654321);
  assert.equal(result.user?.username, "sophea_kh");
});
test("verifyTelegramInitData rejects tampered payload and expired auth_date", () => {
  const token = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
  const now = 17968e5;
  const validPayload = buildSignedInitData(
    {
      auth_date: String(now - 60),
      user: JSON.stringify({ id: 1001, first_name: "Dara" })
    },
    token
  );
  const tampered = validPayload.replace("Dara", "Mallory");
  assert.equal(verifyTelegramInitData(tampered, token, 86400, now).valid, false);
  const expiredPayload = buildSignedInitData(
    {
      auth_date: String(now - 1e5),
      user: JSON.stringify({ id: 1001, first_name: "Dara" })
    },
    token
  );
  assert.equal(verifyTelegramInitData(expiredPayload, token, 86400, now).valid, false);
});
