function getCategoryDisplayName(category, language = "en") {
  const englishName = category?.name ?? category?.name_en ?? "";
  const khmerName = category?.nameKm ?? category?.name_km ?? "";
  return language === "km"
    ? khmerName || englishName
    : englishName || khmerName;
}

export { getCategoryDisplayName };
