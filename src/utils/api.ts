/**
 * Safely resolves the API endpoint URL depending on the runtime context.
 * In local/native environments (like downloaded mobile APK, desktop shortcuts, or offline files),
 * we proxy to the live production server to ensure persistent database state.
 */
export const LIVE_BACKEND_URL = "https://ais-pre-uumvzu2fwrtmxubjm56xe4-358967133641.europe-west3.run.app";

export const isNativeOrFileRuntime = (): boolean => {
  if (typeof window === "undefined") return false;
  return (
    window.location.protocol === "file:" ||
    window.location.protocol.startsWith("capacitor") ||
    window.location.protocol.startsWith("http-keyboard") ||
    (window.location.hostname === "localhost" && window.location.port === "12345")
  );
};

export const getApiUrl = (path: string): string => {
  if (typeof window === "undefined") return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (isNativeOrFileRuntime()) {
    return `${LIVE_BACKEND_URL}${normalizedPath}`;
  }
  return normalizedPath;
};

export const resolveAssetUrl = (assetUrl?: string): string => {
  if (!assetUrl) return "";
  if (assetUrl.startsWith("data:") || assetUrl.startsWith("http://") || assetUrl.startsWith("https://")) {
    return assetUrl;
  }
  const normalizedPath = assetUrl.startsWith("/") ? assetUrl : `/${assetUrl}`;
  if (isNativeOrFileRuntime()) {
    return `${LIVE_BACKEND_URL}${normalizedPath}`;
  }
  return normalizedPath;
};

