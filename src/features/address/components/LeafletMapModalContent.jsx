import { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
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
import { CAMBODIA_BOUNDS, isCoordinateInCambodia } from "../utils/cambodiaGeo";
import { getCopy } from "../../../utils/i18n";
const CAMBODIA_CENTER = {
  lat: 12.25,
  lng: 104.95,
};
function createCurrentLocationIcon() {
  return L.divIcon({
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.22);"></span>
      <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#2563EB;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
    </div>`,
  });
}
function createSelectedPinIcon() {
  return L.divIcon({
    className: "",
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    html: `<svg width="36" height="44" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.3));cursor:grab;">
      <ellipse cx="18" cy="41.5" rx="6" ry="2.2" fill="rgba(0,0,0,0.22)"/>
      <path d="M18 2C9.71573 2 3 8.71573 3 17C3 27.5 18 41 18 41C18 41 33 27.5 33 17C33 8.71573 26.2843 2 18 2Z" fill="#059669" stroke="#FFFFFF" stroke-width="2.5"/>
      <circle cx="18" cy="17" r="5.5" fill="#FFFFFF"/>
    </svg>`,
  });
}
function deriveTitleFromAddress(address) {
  const firstSegment = address.split(",")[0]?.trim();
  return firstSegment || address.trim();
}
function LeafletMapModalContent({
  initialAddress,
  initialLat,
  initialLng,
  initialPlaceId,
  language,
  onCancel,
  onConfirm,
}) {
  const copy = getCopy(language);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerGroupRef = useRef(null);
  const currentMarkerRef = useRef(null);
  const selectedMarkerRef = useRef(null);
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
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const draftPinRef = useRef(draftPin);
  draftPinRef.current = draftPin;
  const draftTitleRef = useRef(draftTitle);
  draftTitleRef.current = draftTitle;
  const draftAddressRef = useRef(draftAddress);
  draftAddressRef.current = draftAddress;
  const mapFlyTo = useCallback((coords, zoom) => {
    const map = mapRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x > 0 && size.y > 0) {
      map.setView([coords.lat, coords.lng], zoom, {
        animate: true,
      });
    } else {
      map.setView([coords.lat, coords.lng], zoom, {
        animate: false,
      });
    }
  }, []);
  const snapMarkerToPreviousValid = useCallback(() => {
    const previous = draftPinRef.current;
    if (selectedMarkerRef.current) {
      if (previous) {
        selectedMarkerRef.current.setLatLng([previous.lat, previous.lng]);
      } else {
        selectedMarkerRef.current.remove();
        selectedMarkerRef.current = null;
      }
    }
  }, []);
  const reverseGeocode = useCallback(
    async (coords) => {
      if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
        snapMarkerToPreviousValid();
        setStatusMessage(copy.addressMap.outsideCambodiaError);
        return;
      }
      const previousPin = draftPinRef.current;
      const previousTitle = draftTitleRef.current;
      const previousAddress = draftAddressRef.current;
      setDraftPin(coords);
      setIsReverseGeocoding(true);
      setStatusMessage(null);
      try {
        const params = new URLSearchParams({
          lat: String(coords.lat),
          lng: String(coords.lng),
          language: language === "km" ? "km" : "en",
        });
        const resp = await fetch(`/api/maps/osm-reverse?${params.toString()}`);
        const payload = await resp.json().catch(() => ({}));
        if (resp.status === 400 || payload.outsideCambodia) {
          setDraftPin(previousPin);
          setDraftTitle(previousTitle);
          setDraftAddress(previousAddress);
          if (selectedMarkerRef.current) {
            if (previousPin) {
              selectedMarkerRef.current.setLatLng([
                previousPin.lat,
                previousPin.lng,
              ]);
            } else {
              selectedMarkerRef.current.remove();
              selectedMarkerRef.current = null;
            }
          }
          setStatusMessage(copy.addressMap.outsideCambodiaError);
          return;
        }
        const resolvedAddress =
          payload.formattedAddress?.trim() ||
          `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        const resolvedTitle =
          payload.title?.trim() || deriveTitleFromAddress(resolvedAddress);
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
        setIsReverseGeocoding(false);
      }
    },
    [copy.addressMap.outsideCambodiaError, language, snapMarkerToPreviousValid],
  );
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (
      !currentLocation ||
      !isCoordinateInCambodia(currentLocation.lat, currentLocation.lng)
    ) {
      if (currentMarkerRef.current) {
        currentMarkerRef.current.remove();
        currentMarkerRef.current = null;
      }
      return;
    }
    if (!currentMarkerRef.current) {
      currentMarkerRef.current = L.marker(
        [currentLocation.lat, currentLocation.lng],
        {
          icon: createCurrentLocationIcon(),
          interactive: false,
          zIndexOffset: 200,
        },
      ).addTo(map);
    } else {
      currentMarkerRef.current.setLatLng([
        currentLocation.lat,
        currentLocation.lng,
      ]);
    }
  }, [currentLocation]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!draftPin || !isCoordinateInCambodia(draftPin.lat, draftPin.lng)) {
      if (selectedMarkerRef.current) {
        selectedMarkerRef.current.remove();
        selectedMarkerRef.current = null;
      }
      return;
    }
    if (!selectedMarkerRef.current) {
      const marker = L.marker([draftPin.lat, draftPin.lng], {
        icon: createSelectedPinIcon(),
        draggable: true,
        zIndexOffset: 500,
      }).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        const coords = {
          lat: pos.lat,
          lng: pos.lng,
        };
        setShowDropdown(false);
        if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
          snapMarkerToPreviousValid();
          setStatusMessage(copy.addressMap.outsideCambodiaError);
          return;
        }
        map.panTo([coords.lat, coords.lng], {
          animate: true,
        });
        void reverseGeocode(coords);
      });
      selectedMarkerRef.current = marker;
    } else {
      selectedMarkerRef.current.setLatLng([draftPin.lat, draftPin.lng]);
    }
  }, [
    copy.addressMap.outsideCambodiaError,
    draftPin,
    reverseGeocode,
    snapMarkerToPreviousValid,
  ]);
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    const startCenter = hasValidInitialCoords
      ? {
          lat: initialLat,
          lng: initialLng,
        }
      : CAMBODIA_CENTER;
    const cambodiaMaxBounds = L.latLngBounds(
      [CAMBODIA_BOUNDS.south - 0.35, CAMBODIA_BOUNDS.west - 0.35],
      [CAMBODIA_BOUNDS.north + 0.35, CAMBODIA_BOUNDS.east + 0.35],
    );
    const map = L.map(container, {
      center: [startCenter.lat, startCenter.lng],
      zoom: hasValidInitialCoords ? 16 : 7,
      minZoom: 6,
      maxZoom: 19,
      maxBounds: cambodiaMaxBounds,
      maxBoundsViscosity: 0.85,
      zoomControl: false,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
    });
    const tileGroup = L.layerGroup().addTo(map);
    tileLayerGroupRef.current = tileGroup;
    map.on("click", (event) => {
      const coords = {
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      };
      setShowDropdown(false);
      setPermissionDenied(false);
      if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
        setStatusMessage(copy.addressMap.outsideCambodiaError);
        return;
      }
      map.panTo([coords.lat, coords.lng], {
        animate: true,
      });
      void reverseGeocode(coords);
    });
    mapRef.current = map;
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerGroupRef.current = null;
      currentMarkerRef.current = null;
      selectedMarkerRef.current = null;
    };
  }, [
    copy.addressMap.outsideCambodiaError,
    hasValidInitialCoords,
    initialLat,
    initialLng,
    reverseGeocode,
  ]);
  useEffect(() => {
    const group = tileLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (mapMode === "satellite") {
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Imagery &copy; Esri",
          maxNativeZoom: 18,
          maxZoom: 19,
        },
      ).addTo(group);
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
        {
          maxNativeZoom: 18,
          maxZoom: 19,
          opacity: 0.88,
        },
      ).addTo(group);
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        {
          maxNativeZoom: 18,
          maxZoom: 19,
          opacity: 0.92,
        },
      ).addTo(group);
      return;
    }
    const primaryTiles = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxNativeZoom: 18,
        maxZoom: 19,
      },
    ).addTo(group);
    let tileErrors = 0;
    let fallbackAdded = false;
    primaryTiles.on("tileerror", () => {
      tileErrors += 1;
      if (!fallbackAdded && tileErrors >= 4) {
        fallbackAdded = true;
        L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
          {
            attribution: "Tiles &copy; Esri",
            maxNativeZoom: 18,
            maxZoom: 19,
          },
        ).addTo(group);
      }
    });
  }, [mapMode]);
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
            mapFlyTo(CAMBODIA_CENTER, 7);
          }
          return;
        }
        setCurrentLocation(coords);
        if (!draftPinRef.current) {
          mapFlyTo(coords, 16);
          void reverseGeocode(coords);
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
    copy.addressMap.currentLocationOutsideCambodia,
    copy.addressMap.geolocationDenied,
    mapFlyTo,
    reverseGeocode,
  ]);
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      setHasSearched(false);
      return;
    }
    let cancelled = false;
    setIsSearching(true);
    setHasSearched(false);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: trimmed,
          language: language === "km" ? "km" : "en",
        });
        const resp = await fetch(`/api/maps/osm-search?${params.toString()}`);
        const data = await resp.json().catch(() => ({}));
        if (cancelled) return;
        const filtered = (
          Array.isArray(data.results) ? data.results : []
        ).filter((item) => isCoordinateInCambodia(item.lat, item.lng));
        setSearchResults(filtered);
        setHasSearched(true);
      } catch {
        if (!cancelled) {
          setSearchResults([]);
          setHasSearched(true);
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, language]);
  const handleSelectSearchResult = (result) => {
    const coords = {
      lat: result.lat,
      lng: result.lng,
    };
    if (!isCoordinateInCambodia(coords.lat, coords.lng)) {
      setStatusMessage(copy.addressMap.outsideCambodiaError);
      return;
    }
    setDraftPin(coords);
    setDraftTitle(result.title);
    setDraftAddress(result.label);
    setDraftPlaceId(result.placeId);
    setSearchQuery(result.title);
    setShowDropdown(false);
    setPermissionDenied(false);
    setStatusMessage(null);
    mapFlyTo(coords, 16);
  };
  const handleSearchSubmit = async () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    if (searchResults.length > 0) {
      handleSelectSearchResult(searchResults[0]);
      return;
    }
    setIsSearching(true);
    setShowDropdown(true);
    try {
      const params = new URLSearchParams({
        q: trimmed,
        language: language === "km" ? "km" : "en",
      });
      const resp = await fetch(`/api/maps/osm-search?${params.toString()}`);
      const data = await resp.json().catch(() => ({}));
      const list = (Array.isArray(data.results) ? data.results : []).filter(
        (item) => isCoordinateInCambodia(item.lat, item.lng),
      );
      setSearchResults(list);
      setHasSearched(true);
      if (list.length > 0) {
        handleSelectSearchResult(list[0]);
      } else {
        setStatusMessage(copy.addressMap.noResultsInCambodia);
      }
    } catch {
      setSearchResults([]);
      setHasSearched(true);
      setStatusMessage(copy.addressMap.noResultsInCambodia);
    } finally {
      setIsSearching(false);
    }
  };
  const handleReturnToCurrentLocation = () => {
    setShowDropdown(false);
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
          mapFlyTo(CAMBODIA_CENTER, 7);
          return;
        }
        setCurrentLocation(coords);
        mapFlyTo(coords, 16);
        void reverseGeocode(coords);
      },
      () => {
        setIsDetectingLocation(false);
        if (
          currentLocation &&
          isCoordinateInCambodia(currentLocation.lat, currentLocation.lng)
        ) {
          mapFlyTo(currentLocation, 16);
          void reverseGeocode(currentLocation);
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
  };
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
  const shouldShowSearchDropdown =
    showDropdown &&
    searchQuery.trim().length >= 2 &&
    (isSearching || hasSearched);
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
      <div
        className={`relative flex-1 min-h-[280px] sm:min-h-[400px] w-full overflow-hidden transition-colors ${mapMode === "satellite" ? "bg-[#101820]" : "bg-[#f4f1ea] dark:bg-stone-900"}`}
      >
        <div
          ref={mapContainerRef}
          className="absolute inset-0 w-full h-full z-0"
        />
        <div className="absolute top-3 left-3 right-3 z-[450] pointer-events-none">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <div className="relative rounded-2xl bg-white/95 dark:bg-[#191816]/95 backdrop-blur-md border border-stone-200/90 dark:border-stone-700/90 shadow-lg">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowDropdown(true);
                  setStatusMessage(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSearchSubmit();
                  }
                }}
                placeholder={copy.addressMap.searchPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-10 rounded-2xl bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
              />
              {isSearching ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#059669] dark:text-[#6EE7B7] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              ) : searchQuery.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setHasSearched(false);
                    setShowDropdown(false);
                  }}
                  aria-label={copy.addressMap.clearAddress}
                  className="w-7 h-7 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
            {shouldShowSearchDropdown && (
              <div className="mt-1.5 rounded-2xl bg-white/98 dark:bg-[#191816]/98 backdrop-blur-md border border-stone-200 dark:border-stone-700 shadow-xl overflow-hidden">
                {isSearching && searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-stone-500 dark:text-stone-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#059669] dark:text-[#6EE7B7]" />
                    <span>{copy.addressMap.locatingAddress}</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/20 flex items-center gap-2">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.addressMap.noResultsInCambodia}</span>
                  </div>
                ) : (
                  <ul
                    role="listbox"
                    className="divide-y divide-stone-100 dark:divide-stone-800 max-h-60 overflow-y-auto"
                  >
                    {searchResults.map((result) => (
                      <li key={result.placeId}>
                        <button
                          type="button"
                          onClick={() => handleSelectSearchResult(result)}
                          className="w-full px-4 py-2.5 text-left hover:bg-stone-50 dark:hover:bg-stone-800/80 flex items-start gap-2.5 transition-colors"
                        >
                          <MapPin className="w-4 h-4 mt-0.5 text-[#059669] dark:text-[#6EE7B7] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {result.title}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                              {result.subtitle}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
        <div
          role="group"
          aria-label={copy.addressMap.mapStyleLabel}
          className="absolute left-3 top-[68px] sm:top-auto sm:bottom-7 z-[400] rounded-xl bg-white/95 dark:bg-[#191816]/95 backdrop-blur-md border border-stone-200 dark:border-stone-700 shadow-md p-1 flex items-center gap-1"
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
        <div className="absolute right-3 bottom-7 z-[400] flex flex-col items-end gap-2">
          <div className="rounded-xl bg-white/95 dark:bg-[#191816]/95 border border-stone-200 dark:border-stone-700 shadow-md overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label={copy.addressMap.zoomIn}
              title={copy.addressMap.zoomIn}
              className="w-11 h-11 flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 border-b border-stone-200/80 dark:border-stone-700/80 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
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
            disabled={isDetectingLocation}
            aria-label={copy.addressMap.returnToCurrentLocation}
            title={copy.addressMap.returnToCurrentLocation}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/95 dark:bg-[#191816]/95 border border-stone-200 dark:border-stone-700 shadow-md flex items-center gap-2 text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors disabled:opacity-60"
          >
            {isDetectingLocation ? (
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
              {isReverseGeocoding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                {copy.addressMap.selectedLocationLabel}
              </p>
              {isReverseGeocoding ? (
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100 leading-snug">
                  {copy.addressMap.locatingAddress}
                </p>
              ) : draftPin && (draftTitle.trim() || draftAddress.trim()) ? (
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
              disabled={!canConfirm || isReverseGeocoding}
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
export { LeafletMapModalContent };
