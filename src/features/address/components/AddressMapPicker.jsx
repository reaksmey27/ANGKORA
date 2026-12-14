import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  Info,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Minus,
  Plus,
  Satellite,
  Search,
  X,
} from "lucide-react";
import { getCopy } from "../../../utils/i18n";
import {
  isQuotaError,
  useAutocompleteSuggestions,
} from "../hooks/useAutocompleteSuggestions";
import { LeafletMapModalContent } from "./LeafletMapModalContent";
import {
  CAMBODIA_BOUNDS,
  PHNOM_PENH_CENTER,
  isCoordinateInCambodia,
} from "../utils/cambodiaGeo";
const PHNOM_PENH_VIEWPORT_CENTER = PHNOM_PENH_CENTER;
const CAMBODIA_CENTER = {
  lat: 12.25,
  lng: 104.95,
};
function isWithinCambodia(coords) {
  if (!coords) return false;
  return isCoordinateInCambodia(coords.lat, coords.lng);
}
function deriveTitleFromAddress(address) {
  const firstSegment = address.split(",")[0]?.trim();
  return firstSegment || address.trim();
}
function GoogleMapModalContent({
  initialAddress,
  initialLat,
  initialLng,
  initialPlaceId,
  language,
  onCancel,
  onConfirm,
}) {
  const copy = getCopy(language);
  const mapInstanceId = useId();
  const map = useMap(mapInstanceId);
  const placesLib = useMapsLibrary("places");
  const apiStatus = useApiLoadingStatus();
  const hasValidInitialCoords =
    typeof initialLat === "number" &&
    typeof initialLng === "number" &&
    isCoordinateInCambodia(initialLat, initialLng);
  const [draftPin, setDraftPin] = useState(
    hasValidInitialCoords
      ? {
          lat: initialLat,
          lng: initialLng,
        }
      : null,
  );
  const [draftTitle, setDraftTitle] = useState(() =>
    deriveTitleFromAddress(initialAddress),
  );
  const [draftAddress, setDraftAddress] = useState(initialAddress);
  const [draftPlaceId, setDraftPlaceId] = useState(initialPlaceId);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [mapMode, setMapMode] = useState("normal");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [enableAutocomplete, setEnableAutocomplete] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const blurTimerRef = useRef(null);
  const centeredOnCurrentRef = useRef(false);
  const draftPinRef = useRef(draftPin);
  draftPinRef.current = draftPin;
  const draftTitleRef = useRef(draftTitle);
  draftTitleRef.current = draftTitle;
  const draftAddressRef = useRef(draftAddress);
  draftAddressRef.current = draftAddress;
  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);
  const cambodiaBiasCenter = useMemo(() => {
    if (isWithinCambodia(draftPin)) return draftPin;
    if (isWithinCambodia(currentLocation)) return currentLocation;
    return PHNOM_PENH_VIEWPORT_CENTER;
  }, [draftPin, currentLocation]);
  const autocompleteOptions = useMemo(
    () => ({
      includedRegionCodes: ["kh"],
      language: language === "km" ? "km" : "en",
      region: "KH",
      locationBias: {
        center: cambodiaBiasCenter,
        radius: 5e4,
      },
    }),
    [language, cambodiaBiasCenter],
  );
  const {
    suggestions,
    isLoading: suggestionsLoading,
    resetSession,
  } = useAutocompleteSuggestions(
    searchQuery,
    enableAutocomplete && isSearchFocused,
    autocompleteOptions,
  );
  const reverseGeocodeCoordinates = useCallback(
    async (coords) => {
      if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
        setStatusMessage(copy.addressMap.outsideCambodiaError);
        return;
      }
      const previousPin = draftPinRef.current;
      const previousTitle = draftTitleRef.current;
      const previousAddress = draftAddressRef.current;
      setDraftPin(coords);
      setIsGeocoding(true);
      setStatusMessage(null);
      try {
        const params = new URLSearchParams({
          lat: String(coords.lat),
          lng: String(coords.lng),
          language: language === "km" ? "km" : "en",
        });
        const resp = await fetch(
          `/api/maps/reverse-geocode?${params.toString()}`,
        );
        const payload = await resp.json().catch(() => ({}));
        if (resp.status === 400 || payload.outsideCambodia) {
          setDraftPin(previousPin);
          setDraftTitle(previousTitle);
          setDraftAddress(previousAddress);
          setStatusMessage(copy.addressMap.outsideCambodiaError);
          return;
        }
        if (resp.status === 429 || payload.status === "RESOURCE_EXHAUSTED") {
          window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
          setStatusMessage(payload.error || copy.addressMap.mapUnavailable);
          const fallback =
            previousAddress.trim() ||
            `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
          setDraftTitle(
            previousTitle.trim() || deriveTitleFromAddress(fallback),
          );
          setDraftAddress(fallback);
          return;
        }
        if (!resp.ok) {
          const fallback =
            previousAddress.trim() ||
            `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
          setDraftTitle(
            previousTitle.trim() || deriveTitleFromAddress(fallback),
          );
          setDraftAddress(fallback);
          return;
        }
        const resolvedAddress =
          payload.formattedAddress?.trim() ||
          payload.district?.trim() ||
          `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        const resolvedTitle =
          payload.title?.trim() ||
          payload.district?.trim() ||
          deriveTitleFromAddress(resolvedAddress);
        setDraftTitle(resolvedTitle);
        setDraftAddress(resolvedAddress);
        setDraftPlaceId(payload.placeId || void 0);
      } catch {
        const fallback =
          previousAddress.trim() ||
          `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        setDraftTitle(previousTitle.trim() || deriveTitleFromAddress(fallback));
        setDraftAddress(fallback);
      } finally {
        setIsGeocoding(false);
      }
    },
    [
      language,
      copy.addressMap.mapUnavailable,
      copy.addressMap.outsideCambodiaError,
    ],
  );
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setPermissionDenied(true);
      setStatusMessage(copy.addressMap.geolocationDenied);
      return;
    }
    let cancelled = false;
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setPermissionDenied(false);
        setIsDetectingLocation(false);
        if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
          setCurrentLocation(null);
          if (!draftPinRef.current) {
            setStatusMessage(copy.addressMap.currentLocationOutsideCambodia);
            if (map) {
              map.panTo(CAMBODIA_CENTER);
              map.setZoom(7);
            }
          }
          return;
        }
        setCurrentLocation(coords);
        if (!draftPinRef.current) {
          centeredOnCurrentRef.current = true;
          if (map) {
            map.panTo(coords);
            map.setZoom(16);
          }
          void reverseGeocodeCoordinates(coords);
        }
      },
      () => {
        if (cancelled) return;
        setIsDetectingLocation(false);
        setPermissionDenied(true);
        setStatusMessage(copy.addressMap.geolocationDenied);
      },
      {
        enableHighAccuracy: true,
        timeout: 1e4,
        maximumAge: 6e4,
      },
    );
    return () => {
      cancelled = true;
    };
  }, [
    map,
    copy.addressMap.currentLocationOutsideCambodia,
    copy.addressMap.geolocationDenied,
    reverseGeocodeCoordinates,
  ]);
  useEffect(() => {
    if (
      map &&
      currentLocation &&
      isCoordinateInCambodia(currentLocation.lat, currentLocation.lng) &&
      !draftPin &&
      !centeredOnCurrentRef.current
    ) {
      centeredOnCurrentRef.current = true;
      map.panTo(currentLocation);
      map.setZoom(16);
    }
  }, [map, currentLocation, draftPin]);
  const handleSelectSuggestion = useCallback(
    async (suggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      setIsGeocoding(true);
      setStatusMessage(null);
      try {
        await place.fetchFields({
          fields: ["displayName", "formattedAddress", "location", "viewport"],
        });
        const nextLat = place.location?.lat();
        const nextLng = place.location?.lng();
        const label =
          place.formattedAddress ||
          place.displayName ||
          suggestion.placePrediction.text.text;
        if (
          typeof nextLat !== "number" ||
          typeof nextLng !== "number" ||
          !isCoordinateInCambodia(nextLat, nextLng)
        ) {
          setStatusMessage(copy.addressMap.outsideCambodiaError);
          setEnableAutocomplete(false);
          setIsSearchFocused(false);
          resetSession();
          return;
        }
        const coords = {
          lat: nextLat,
          lng: nextLng,
        };
        setDraftPin(coords);
        if (map) {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else {
            map.panTo(coords);
            map.setZoom(16);
          }
        }
        setDraftTitle(place.displayName || deriveTitleFromAddress(label));
        setDraftAddress(label);
        setDraftPlaceId(place.id);
        setSearchQuery(place.displayName || label);
        setEnableAutocomplete(false);
        setIsSearchFocused(false);
        resetSession();
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
        }
        console.error("Place detail fetch halted:", err);
      } finally {
        setIsGeocoding(false);
      }
    },
    [placesLib, map, resetSession, copy.addressMap.outsideCambodiaError],
  );
  const handleGeocodeSearch = useCallback(async () => {
    const query = searchQuery.trim();
    if (query.length < 2) return;
    setIsGeocoding(true);
    setStatusMessage(null);
    try {
      const params = new URLSearchParams({
        address: query,
        language: language === "km" ? "km" : "en",
      });
      const resp = await fetch(`/api/maps/geocode?${params.toString()}`);
      const payload = await resp.json().catch(() => ({}));
      if (resp.status === 429 || payload.status === "RESOURCE_EXHAUSTED") {
        window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
        setStatusMessage(payload.error || copy.addressMap.mapUnavailable);
        return;
      }
      if (
        !resp.ok ||
        !payload.found ||
        typeof payload.lat !== "number" ||
        typeof payload.lng !== "number" ||
        !isCoordinateInCambodia(payload.lat, payload.lng)
      ) {
        setStatusMessage(copy.addressMap.noResultsInCambodia);
        return;
      }
      const coords = {
        lat: payload.lat,
        lng: payload.lng,
      };
      const fullAddress = payload.formattedAddress || query;
      setDraftPin(coords);
      setDraftTitle(payload.district || deriveTitleFromAddress(fullAddress));
      setDraftAddress(fullAddress);
      setDraftPlaceId(payload.placeId || void 0);
      setEnableAutocomplete(false);
      setIsSearchFocused(false);
      if (map) {
        map.panTo(coords);
        map.setZoom(16);
      }
    } catch {
      setStatusMessage(copy.addressMap.noResultsInCambodia);
    } finally {
      setIsGeocoding(false);
    }
  }, [
    searchQuery,
    language,
    map,
    copy.addressMap.mapUnavailable,
    copy.addressMap.noResultsInCambodia,
  ]);
  const handleReturnToCurrentLocation = useCallback(() => {
    setIsSearchFocused(false);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setPermissionDenied(true);
      setStatusMessage(copy.addressMap.geolocationDenied);
      return;
    }
    setIsDetectingLocation(true);
    setStatusMessage(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setPermissionDenied(false);
        setIsDetectingLocation(false);
        if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
          setCurrentLocation(null);
          setStatusMessage(copy.addressMap.currentLocationOutsideCambodia);
          if (map) {
            map.panTo(CAMBODIA_CENTER);
            map.setZoom(7);
          }
          return;
        }
        setCurrentLocation(coords);
        if (map) {
          map.panTo(coords);
          map.setZoom(16);
        }
        void reverseGeocodeCoordinates(coords);
      },
      () => {
        setIsDetectingLocation(false);
        if (
          currentLocation &&
          isCoordinateInCambodia(currentLocation.lat, currentLocation.lng) &&
          map
        ) {
          map.panTo(currentLocation);
          map.setZoom(16);
          void reverseGeocodeCoordinates(currentLocation);
          return;
        }
        setPermissionDenied(true);
        setStatusMessage(copy.addressMap.geolocationDenied);
      },
      {
        enableHighAccuracy: true,
        timeout: 8e3,
      },
    );
  }, [
    map,
    currentLocation,
    reverseGeocodeCoordinates,
    copy.addressMap.currentLocationOutsideCambodia,
    copy.addressMap.geolocationDenied,
  ]);
  const handleMapClick = useCallback(
    (ev) => {
      setIsSearchFocused(false);
      const clicked = ev.detail.latLng;
      if (!clicked) return;
      if (!isCoordinateInCambodia(clicked.lat, clicked.lng)) {
        setStatusMessage(copy.addressMap.outsideCambodiaError);
        return;
      }
      if (map) {
        map.panTo({
          lat: clicked.lat,
          lng: clicked.lng,
        });
      }
      void reverseGeocodeCoordinates({
        lat: clicked.lat,
        lng: clicked.lng,
      });
    },
    [map, reverseGeocodeCoordinates, copy.addressMap.outsideCambodiaError],
  );
  const handleMarkerDragEnd = useCallback(
    (ev) => {
      setIsSearchFocused(false);
      if (!ev.latLng) return;
      const coords = {
        lat: ev.latLng.lat(),
        lng: ev.latLng.lng(),
      };
      if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
        setStatusMessage(copy.addressMap.outsideCambodiaError);
        if (draftPinRef.current) {
          setDraftPin({
            ...draftPinRef.current,
          });
        }
        return;
      }
      if (map) {
        map.panTo(coords);
      }
      void reverseGeocodeCoordinates(coords);
    },
    [map, reverseGeocodeCoordinates, copy.addressMap.outsideCambodiaError],
  );
  const handleZoomDelta = (delta) => {
    if (!map) return;
    const currentZoom = map.getZoom() ?? 14;
    map.setZoom(Math.max(6, Math.min(20, currentZoom + delta)));
  };
  const mapHasFailed =
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;
  const showDropdown =
    enableAutocomplete && isSearchFocused && searchQuery.trim().length >= 2;
  const handleConfirm = () => {
    if (!draftPin) return;
    if (!isCoordinateInCambodia(draftPin.lat, draftPin.lng)) {
      setStatusMessage(copy.addressMap.outsideCambodiaError);
      return;
    }
    const resolvedAddress =
      draftAddress.trim() ||
      `${draftPin.lat.toFixed(5)}, ${draftPin.lng.toFixed(5)}`;
    onConfirm({
      address: resolvedAddress,
      lat: draftPin.lat,
      lng: draftPin.lng,
      placeId: draftPlaceId,
    });
  };
  const canConfirm = Boolean(
    draftPin && isCoordinateInCambodia(draftPin.lat, draftPin.lng),
  );
  const showDistinctAddress =
    Boolean(draftAddress.trim()) && draftAddress.trim() !== draftTitle.trim();
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 sm:px-5 py-3 border-b border-stone-200/80 dark:border-stone-800 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#191816]">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100 truncate">
            {copy.addressMap.modalTitle}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
            {isDetectingLocation
              ? copy.addressMap.detectingLocation
              : copy.addressMap.cambodiaOnlyHint}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={copy.addressMap.cancel}
          className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="relative flex-1 min-h-[280px] sm:min-h-[400px] w-full bg-[#f4f1ea] dark:bg-stone-900">
        {mapHasFailed ? (
          <div className="h-full flex items-center justify-center p-6 text-center text-xs text-stone-600 dark:text-stone-300">
            {copy.addressMap.mapUnavailable}
          </div>
        ) : (
          <GoogleMap
            id={mapInstanceId}
            mapId="DEMO_MAP_ID"
            defaultCenter={draftPin ?? currentLocation ?? CAMBODIA_CENTER}
            defaultZoom={draftPin || currentLocation ? 16 : 7}
            minZoom={6}
            mapTypeId={mapMode === "satellite" ? "hybrid" : "roadmap"}
            restriction={{
              latLngBounds: CAMBODIA_BOUNDS,
              strictBounds: false,
            }}
            gestureHandling="greedy"
            disableDefaultUI
            onClick={handleMapClick}
            internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
            className="w-full h-full"
          >
            {currentLocation &&
              isCoordinateInCambodia(
                currentLocation.lat,
                currentLocation.lng,
              ) && (
                <AdvancedMarker
                  position={currentLocation}
                  onClick={() =>
                    void reverseGeocodeCoordinates(currentLocation)
                  }
                  title={copy.addressMap.yourLocation}
                >
                  <div className="relative flex items-center justify-center cursor-pointer">
                    <span className="w-7 h-7 rounded-full bg-[#2563EB]/20 absolute" />
                    <span className="w-3.5 h-3.5 rounded-full bg-[#2563EB] border-2 border-white shadow-md relative" />
                  </div>
                </AdvancedMarker>
              )}
            {draftPin && (
              <AdvancedMarker
                position={draftPin}
                draggable
                onDragEnd={handleMarkerDragEnd}
                title={draftAddress || copy.addressMap.selectedPin}
              >
                <Pin
                  background="#059669"
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                />
              </AdvancedMarker>
            )}
          </GoogleMap>
        )}
        <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <div className="relative rounded-2xl bg-white/95 dark:bg-[#191816]/95 backdrop-blur-md border border-stone-200/90 dark:border-stone-700/90 shadow-lg">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                autoComplete="off"
                onFocus={() => {
                  if (blurTimerRef.current !== null) {
                    window.clearTimeout(blurTimerRef.current);
                  }
                  setIsSearchFocused(true);
                }}
                onBlur={() => {
                  blurTimerRef.current = window.setTimeout(() => {
                    setIsSearchFocused(false);
                  }, 180);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setEnableAutocomplete(true);
                  setStatusMessage(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (showDropdown && suggestions.length > 0) {
                      void handleSelectSuggestion(suggestions[0]);
                    } else {
                      void handleGeocodeSearch();
                    }
                  }
                }}
                placeholder={copy.addressMap.searchPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-10 rounded-2xl bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
              />
              {isGeocoding || suggestionsLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#059669] dark:text-[#6EE7B7] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              ) : searchQuery.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setEnableAutocomplete(false);
                  }}
                  aria-label={copy.addressMap.clearAddress}
                  className="w-7 h-7 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
            {showDropdown && (
              <div className="mt-1.5 rounded-2xl bg-white/98 dark:bg-[#191816]/98 backdrop-blur-md border border-stone-200 dark:border-stone-700 shadow-xl overflow-hidden">
                {suggestionsLoading && suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-stone-500 dark:text-stone-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#059669] dark:text-[#6EE7B7]" />
                    <span>{copy.addressMap.locatingAddress}</span>
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/20 flex items-center gap-2">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.addressMap.noResultsInCambodia}</span>
                  </div>
                ) : (
                  <ul
                    role="listbox"
                    className="divide-y divide-stone-100 dark:divide-stone-800 max-h-60 overflow-y-auto"
                  >
                    {suggestions.map((suggestion) => {
                      const prediction = suggestion.placePrediction;
                      if (!prediction) return null;
                      const mainText =
                        prediction.mainText?.text || prediction.text.text;
                      const secondaryText =
                        prediction.secondaryText?.text || "Cambodia";
                      return (
                        <li key={prediction.placeId || prediction.text.text}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              void handleSelectSuggestion(suggestion)
                            }
                            className="w-full px-4 py-2.5 text-left hover:bg-stone-50 dark:hover:bg-stone-800/80 flex items-start gap-2.5 transition-colors"
                          >
                            <MapPin className="w-4 h-4 mt-0.5 text-[#059669] dark:text-[#6EE7B7] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                                {mainText}
                              </p>
                              <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                                {secondaryText}
                              </p>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
        <div
          role="group"
          aria-label={copy.addressMap.mapStyleLabel}
          className="absolute left-3 top-[68px] sm:top-auto sm:bottom-7 z-10 rounded-xl bg-white/95 dark:bg-[#191816]/95 backdrop-blur-md border border-stone-200 dark:border-stone-700 shadow-md p-1 flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => setMapMode("normal")}
            aria-pressed={mapMode === "normal"}
            className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${mapMode === "normal" ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"}`}
          >
            <MapIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.addressMap.normalMap}</span>
          </button>
          <button
            type="button"
            onClick={() => setMapMode("satellite")}
            aria-pressed={mapMode === "satellite"}
            className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${mapMode === "satellite" ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"}`}
          >
            <Satellite className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.addressMap.satelliteMap}</span>
          </button>
        </div>
        <div className="absolute right-3 bottom-7 z-10 flex flex-col items-end gap-2">
          <div className="rounded-xl bg-white/95 dark:bg-[#191816]/95 border border-stone-200 dark:border-stone-700 shadow-md overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => handleZoomDelta(1)}
              aria-label={copy.addressMap.zoomIn}
              title={copy.addressMap.zoomIn}
              className="w-11 h-11 flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 border-b border-stone-200/80 dark:border-stone-700/80 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomDelta(-1)}
              aria-label={copy.addressMap.zoomOut}
              title={copy.addressMap.zoomOut}
              className="w-11 h-11 flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleReturnToCurrentLocation}
            disabled={isDetectingLocation || isGeocoding}
            aria-label={copy.addressMap.returnToCurrentLocation}
            title={copy.addressMap.returnToCurrentLocation}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/95 dark:bg-[#191816]/95 border border-stone-200 dark:border-stone-700 shadow-md flex items-center gap-2 text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors disabled:opacity-60"
          >
            {isDetectingLocation || isGeocoding ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#2563EB] dark:text-sky-400 shrink-0" />
            ) : (
              <LocateFixed className="w-4 h-4 text-[#2563EB] dark:text-sky-400 shrink-0" />
            )}
            <span className="whitespace-nowrap">
              {copy.addressMap.returnToCurrentLocation}
            </span>
          </button>
        </div>
      </div>
      <div className="px-4 sm:px-5 py-3.5 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191816] space-y-3 shrink-0">
        {(permissionDenied || statusMessage) && (
          <div className="px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug">
              {statusMessage || copy.addressMap.geolocationDenied}
            </span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span className="w-9 h-9 rounded-xl bg-[#059669]/10 dark:bg-[#047857]/20 text-[#059669] dark:text-[#6EE7B7] flex items-center justify-center shrink-0 mt-0.5">
              {isGeocoding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                {copy.addressMap.selectedLocationLabel}
              </p>
              {isGeocoding ? (
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100 leading-snug">
                  {copy.addressMap.locatingAddress}
                </p>
              ) : draftTitle.trim() || draftAddress.trim() ? (
                <>
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate leading-snug">
                    {draftTitle.trim() || draftAddress.trim()}
                  </p>
                  {showDistinctAddress && (
                    <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-2 leading-snug">
                      {draftAddress.trim()}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm font-medium text-stone-600 dark:text-stone-300 leading-snug">
                  {copy.addressMap.tapOrDragHint}
                </p>
              )}
              {draftPin && (
                <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                  {draftPin.lat.toFixed(5)}
                  {", "}
                  {draftPin.lng.toFixed(5)}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
            >
              {copy.addressMap.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!canConfirm || isGeocoding}
              className="min-h-[44px] flex-1 sm:flex-none px-5 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-[0_4px_14px_rgba(5,150,105,0.22)] disabled:opacity-50"
            >
              {copy.addressMap.confirmLocation}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
function AddressMapPicker({
  inputId,
  label,
  value,
  lat,
  lng,
  placeId,
  language = "en",
  mapsEnabled,
  error,
  onChange,
  onConfirmLocation,
}) {
  const generatedId = useId();
  const fieldId = inputId || generatedId;
  const copy = getCopy(language);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  useEffect(() => {
    if (!isMapModalOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsMapModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMapModalOpen]);
  const handleConfirm = (selection) => {
    onChange(selection);
    onConfirmLocation?.(selection);
    setIsMapModalOpen(false);
  };
  return (
    <div className="space-y-2">
      <label
        htmlFor={fieldId}
        className="block text-xs font-medium text-stone-700 dark:text-stone-300"
      >
        {label || copy.addressMap.fieldLabel}
      </label>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            id={fieldId}
            type="text"
            value={value}
            onChange={(e) =>
              onChange({
                address: e.target.value,
                lat: void 0,
                lng: void 0,
                placeId: void 0,
              })
            }
            placeholder={copy.addressMap.placeholder}
            className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
          />
          {value.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  address: "",
                  lat: void 0,
                  lng: void 0,
                  placeId: void 0,
                })
              }
              aria-label={copy.addressMap.clearAddress}
              className="w-7 h-7 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsMapModalOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#191816] border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <MapPin className="w-4 h-4 text-[#059669] dark:text-[#6EE7B7] shrink-0" />
          <span>{copy.addressMap.chooseOnMap}</span>
        </button>
      </div>
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
      {isMapModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={copy.addressMap.modalTitle}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsMapModalOpen(false);
              }
            }}
          >
            <div className="w-full h-[100dvh] sm:h-[85vh] sm:max-h-[780px] sm:w-[92vw] sm:max-w-4xl bg-white dark:bg-[#191816] sm:rounded-2xl border-0 sm:border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden flex flex-col">
              {mapsEnabled ? (
                <GoogleMapModalContent
                  initialAddress={value}
                  initialLat={lat}
                  initialLng={lng}
                  initialPlaceId={placeId}
                  language={language}
                  onCancel={() => setIsMapModalOpen(false)}
                  onConfirm={handleConfirm}
                />
              ) : (
                <LeafletMapModalContent
                  initialAddress={value}
                  initialLat={lat}
                  initialLng={lng}
                  initialPlaceId={placeId}
                  language={language}
                  onCancel={() => setIsMapModalOpen(false)}
                  onConfirm={handleConfirm}
                />
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
export { AddressMapPicker, PHNOM_PENH_VIEWPORT_CENTER };
