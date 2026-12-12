import crypto from "node:crypto";
function verifyTelegramInitData(initData, botToken, maxAgeSeconds = 86400, nowUnixSeconds = Math.floor(Date.now() / 1e3)) {
  if (!initData || !initData.trim()) {
    return { valid: false, reason: "Missing initData payload." };
  }
  if (!botToken || !botToken.trim()) {
    return { valid: false, reason: "Bot token is not configured on the server." };
  }
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  if (!receivedHash) {
    return { valid: false, reason: "Missing hash signature in initData." };
  }
  const pairs = [];
  params.forEach((value, key) => {
    if (key !== "hash") {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculatedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  const receivedBuf = Buffer.from(receivedHash, "hex");
  const calculatedBuf = Buffer.from(calculatedHash, "hex");
  if (receivedBuf.length !== calculatedBuf.length || !crypto.timingSafeEqual(receivedBuf, calculatedBuf)) {
    return { valid: false, reason: "Invalid Telegram initData signature." };
  }
  const authDateRaw = params.get("auth_date");
  const authDate = authDateRaw ? Number(authDateRaw) : NaN;
  if (Number.isNaN(authDate)) {
    return { valid: false, reason: "Missing or invalid auth_date." };
  }
  if (maxAgeSeconds > 0 && nowUnixSeconds - authDate > maxAgeSeconds) {
    return { valid: false, reason: "Telegram initData session has expired." };
  }
  let parsedUser;
  const rawUser = params.get("user");
  if (rawUser) {
    try {
      parsedUser = JSON.parse(rawUser);
    } catch {
      return { valid: false, reason: "Malformed user JSON inside initData." };
    }
  }
  return {
    valid: true,
    authDate,
    user: parsedUser
  };
}
export {
  verifyTelegramInitData
};
