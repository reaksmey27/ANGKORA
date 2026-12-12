import { useCallback, useEffect, useRef, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
function isQuotaError(err) {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return text.includes("RESOURCE_EXHAUSTED") || text.includes("OVER_QUERY_LIMIT") || text.includes("QuotaExceeded") || text.includes("429");
}
function serializeLatLngVal(pt) {
  if (!pt) return "";
  const lat = typeof pt.lat === "function" ? pt.lat() : pt.lat;
  const lng = typeof pt.lng === "function" ? pt.lng() : pt.lng;
  return `${lat},${lng}`;
}
function serializeAutocompleteOptions(opts) {
  let biasKey = "";
  const b = opts.locationBias;
  if (b) {
    if (typeof b === "string") {
      biasKey = b;
    } else if ("radius" in b && b.center) {
      biasKey = `c:${serializeLatLngVal(b.center)}:${b.radius}`;
    } else if ("getRadius" in b && typeof b.getRadius === "function") {
      biasKey = `ci:${serializeLatLngVal(b.getCenter())}:${b.getRadius()}`;
    } else if ("getNorthEast" in b && typeof b.getNorthEast === "function") {
      const ne = serializeLatLngVal(b.getNorthEast());
      const sw = serializeLatLngVal(b.getSouthWest());
      biasKey = `bi:${ne}:${sw}`;
    } else if ("east" in b) {
      biasKey = `b:${b.north},${b.south},${b.east},${b.west}`;
    } else if ("lat" in b) {
      biasKey = `p:${serializeLatLngVal(b)}`;
    }
  }
  return [
    opts.language ?? "",
    opts.region ?? "",
    opts.includedPrimaryTypes?.join(",") ?? "",
    opts.includedRegionCodes?.join(",") ?? "",
    serializeLatLngVal(opts.origin),
    biasKey
  ].join("|");
}
function useAutocompleteSuggestions(inputString, enabled, requestOptions = {}) {
  const placesLib = useMapsLibrary("places");
  const sessionTokenRef = useRef(null);
  const lastFetchedKeyRef = useRef(null);
  const requestOptionsRef = useRef(requestOptions);
  useEffect(() => {
    requestOptionsRef.current = requestOptions;
  });
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const trimmed = inputString.trim();
  const optionsKey = serializeAutocompleteOptions(requestOptions);
  useEffect(() => {
    if (!enabled || !placesLib) {
      setSuggestions((prev) => prev.length > 0 ? [] : prev);
      setIsLoading(false);
      return;
    }
    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => prev.length > 0 ? [] : prev);
      setError(null);
      setIsLoading(false);
      return;
    }
    const requestKey = `${trimmed}::${optionsKey}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;
    let cancelled = false;
    let completed = false;
    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }
      const request = {
        ...requestOptionsRef.current,
        input: trimmed,
        sessionToken: sessionTokenRef.current
      };
      setIsLoading(true);
      setError(null);
      AutocompleteSuggestion.fetchAutocompleteSuggestions(request).then((res) => {
        if (cancelled) return;
        completed = true;
        setSuggestions(res.suggestions);
        setIsLoading(false);
      }).catch((err) => {
        if (cancelled) return;
        completed = true;
        setSuggestions([]);
        setIsLoading(false);
        setError(err instanceof Error ? err : new Error(String(err)));
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
        }
        console.error("Autocomplete request failed:", err);
      });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [enabled, placesLib, trimmed, optionsKey, retryCount]);
  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);
  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setError(null);
    setSuggestions([]);
    setIsLoading(false);
  }, []);
  return {
    suggestions,
    isLoading,
    error,
    retry,
    resetSession
  };
}
export {
  isQuotaError,
  useAutocompleteSuggestions
};
