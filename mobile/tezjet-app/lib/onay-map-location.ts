export type MapLocationResult =
  | { status: "located"; position: { lat: number; lng: number; timestamp: number } }
  | { status: "denied" | "unavailable" | "timeout" | "error" | "stale" };
export type ForegroundMapLocation = {
  requestForegroundPermissionsAsync: () => Promise<{ granted: boolean }>;
  getCurrentPositionAsync: () => Promise<{ coords: { latitude: number; longitude: number }; timestamp: number; mocked?: boolean }>;
};

/** Caller injects existing expo-location foreground methods, with Balanced
 * accuracy at that boundary. Call request only from the explicit center button.
 * No watcher, import-time permission, background mode, persistence or upload. */
export function createMapLocationRequest(location: ForegroundMapLocation, options: {
  isCurrent: () => boolean; deadlineMs?: number;
}) {
  let disposed = false;
  let pending: Promise<MapLocationResult> | null = null;
  let cancel: (() => void) | null = null;
  return {
    dispose() { disposed = true; cancel?.(); },
    request(): Promise<MapLocationResult> {
      if (disposed || !options.isCurrent()) return Promise.resolve({ status: "stale" });
      if (pending) return pending;
      const result = new Promise<MapLocationResult>(resolve => {
        let settled = false;
        const current = () => !disposed && options.isCurrent();
        const finish = (value: MapLocationResult) => {
          if (settled) return;
          settled = true; clearTimeout(timer); cancel = null;
          resolve(current() ? value : { status: "stale" });
        };
        const timer = setTimeout(() => finish({ status: "timeout" }),
          Math.min(15_000, Math.max(1, options.deadlineMs ?? 10_000)));
        cancel = () => finish({ status: "stale" });
        void (async () => {
          try {
            const permission = await location.requestForegroundPermissionsAsync();
            if (settled) return;
            if (!current()) { finish({ status: "stale" }); return; }
            if (!permission.granted) { finish({ status: "denied" }); return; }
            const observed = await location.getCurrentPositionAsync();
            const { latitude: lat, longitude: lng } = observed.coords;
            if (observed.mocked === true || !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lng) || Math.abs(lng) > 180 ||
                !Number.isFinite(observed.timestamp) || observed.timestamp <= 0) { finish({ status: "unavailable" }); return; }
            finish({ status: "located", position: { lat, lng, timestamp: observed.timestamp } });
          } catch { finish({ status: "error" }); }
        })();
      });
      pending = result;
      void result.finally(() => { if (pending === result) pending = null; });
      return result;
    },
  };
}
