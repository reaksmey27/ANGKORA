function appendActivity(state, title, detail, category) {
  return [
    {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      detail,
      category,
      createdAt: new Date().toISOString(),
    },
    ...state.activity,
  ];
}

function withDeliveryDetails(profile, input, phone, district) {
  const hasCoordinates =
    typeof input.deliveryLat === "number" &&
    typeof input.deliveryLng === "number";
  if (!hasCoordinates && !phone) return profile;

  return {
    ...profile,
    ...(phone ? { phone } : {}),
    ...(hasCoordinates
      ? {
          city: district,
          addressLat: input.deliveryLat,
          addressLng: input.deliveryLng,
          addressPlaceId: input.deliveryPlaceId,
        }
      : {}),
  };
}

export { appendActivity, withDeliveryDetails };
