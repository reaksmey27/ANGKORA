function normalizePublicImageUrl(value, label = "Image URL") {
  const raw = value?.trim();
  if (!raw) return null;
  if (raw.length > 2048) {
    throw new Error(`${label} must be 2048 characters or fewer.`);
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${label} must be a valid public HTTP or HTTPS URL.`);
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password
  ) {
    throw new Error(`${label} must be a public HTTP or HTTPS URL.`);
  }
  return url.toString();
}

function isExternalImageUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export { isExternalImageUrl, normalizePublicImageUrl };
