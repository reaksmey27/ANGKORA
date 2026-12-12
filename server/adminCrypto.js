import crypto from "node:crypto";
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function signAdminToken(input, secret, ttlSeconds = 60 * 60 * 8, nowSeconds = Math.floor(Date.now() / 1e3)) {
  const payload = {
    sub: input.sub,
    email: input.email,
    role: input.role,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}
function verifyAdminToken(token, secret, nowSeconds = Math.floor(Date.now() / 1e3)) {
  if (!token || !secret) {
    return { valid: false, reason: "Missing token or signing secret." };
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "Malformed token format." };
  }
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) {
    return { valid: false, reason: "Incomplete token segments." };
  }
  const expectedSig = crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: "Invalid token signature." };
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    );
    if (typeof parsed.sub !== "string" || typeof parsed.email !== "string" || typeof parsed.role !== "string" || typeof parsed.exp !== "number") {
      return { valid: false, reason: "Invalid token claims." };
    }
    if (nowSeconds >= parsed.exp) {
      return { valid: false, reason: "Admin session expired." };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: "Corrupted token payload." };
  }
}
function safeTimingEqualText(a, b) {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
export {
  hashPassword,
  safeTimingEqualText,
  signAdminToken,
  verifyAdminToken,
  verifyPassword
};
