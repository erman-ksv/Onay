import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { buildOnayMapModel, createOnayMapContextKey, isMapCoordinate } from "../lib/onay-map-model";
import { validateMapSelectionEvent, type MapSelection, type MapSelectionEvent, type MapStopRole } from "../lib/onay-interactive-map-contract";
import { getDevelopmentMapProvider, getMapProviderAttributions, isValidatedMapProvider, type ApprovedMapProvider } from "../lib/onay-map-provider";
import type { MapLocationResult } from "../lib/onay-map-location";
import { getOnayMapCopy, onayInteractiveMapPalette, ONAY_MAP_MIN_TOUCH_TARGET, type OnayMapLanguage } from "../lib/onay-interactive-map-presentation";
import type { DriverDirection, DriverRouteOption } from "../lib/driver-routes";
import type { OnayMapCameraCommand } from "./OnayMapSurface";

export type OnayInteractiveMapProps = {
  /** Opaque non-secret scope: replace when the account or API endpoint changes. */
  contextKey: string;
  route: DriverRouteOption | null;
  direction: DriverDirection;
  selection?: MapSelection;
  providerConfig?: ApprovedMapProvider | null;
  onSelectStop: (event: MapSelectionEvent) => void;
  onDirectionChange: (direction: DriverDirection) => void;
  requestCurrentPosition?: () => Promise<MapLocationResult>;
  routeStatus?: "idle" | "loading" | "ready" | "empty" | "error";
  offline?: boolean;
  disabled?: boolean;
  onRetry?: () => void;
  language?: OnayMapLanguage;
  theme?: "light" | "dark";
};
class MapBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}
const emptySelection: MapSelection = {};
const roles: MapStopRole[] = ["A", "B", "C"];

/** R10 controlled view only. No API calls, order creation, driver or GPS watches. */
export default function OnayInteractiveMap({ contextKey, route, direction, selection = emptySelection, providerConfig,
  onSelectStop, onDirectionChange, requestCurrentPosition, routeStatus = "ready", offline = false,
  disabled = false, onRetry, language = "ru", theme = "dark" }: OnayInteractiveMapProps) {
  const copy = getOnayMapCopy(language), palette = onayInteractiveMapPalette(theme);
  const model = useMemo(() => buildOnayMapModel(route, direction, selection), [route, direction, selection]);
  const configuredProvider = providerConfig === undefined ? getDevelopmentMapProvider() : providerConfig;
  const provider = isValidatedMapProvider(configuredProvider) ? configuredProvider : null;
  const [role, setRole] = useState<MapStopRole>("A");
  const [attempt, setAttempt] = useState(0);
  const [contextVersion] = useState(createOnayMapContextKey);
  const renderKey = contextVersion(JSON.stringify([contextKey, model.key, provider, offline, routeStatus, attempt]));
  const latestKey = useRef(renderKey); latestKey.current = renderKey;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [surfaceState, setSurfaceState] = useState<{ key: string; status: "ready" | "error" } | null>(null);
  const phase = surfaceState?.key === renderKey ? surfaceState.status : "loading";
  const [gps, setGps] = useState<{ key: string; result: MapLocationResult | { status: "loading" } } | null>(null);
  const currentGps = gps?.key === renderKey ? gps.result : null;
  const [cameraState, setCameraState] = useState<{ key: string; command: OnayMapCameraCommand } | null>(null);
  const cameraCommand = cameraState?.key === renderKey ? cameraState.command : null;
  const sequence = useRef(0), gpsFlight = useRef(false);
  const Surface = useMemo(() => lazy(() => import("./OnayMapSurface")), [attempt]);
  const native = Platform.OS !== "web";
  const canRender = native && !!provider && model.status === "ready" && !offline && routeStatus === "ready";
  const stateLabel = routeStatus === "loading" ? copy.loading : routeStatus === "error" ? copy.error
    : !model.route ? copy.noRoute : !provider ? copy.providerUnavailable : !native ? copy.notNativeCapable
    : offline ? copy.offline : model.status === "no-geometry" ? copy.noGeometry : phase === "error" ? copy.error
    : phase === "loading" ? copy.loading : "";
  const roleLabel = (value: MapStopRole) => value === "A" ? copy.selectPickup : value === "B" ? copy.selectDestination : copy.selectIntermediate;
  function selectStop(stopId: string) {
    if (disabled || !model.route || !mounted.current || latestKey.current !== renderKey) return;
    const event = validateMapSelectionEvent({ role, stopId, routeId: model.route.id, routeUpdatedAt: model.route.updatedAt, direction }, model.route, direction, selection);
    if (event) onSelectStop(event);
  }
  function chooseDirection(value: DriverDirection) {
    if (!disabled && mounted.current && latestKey.current === renderKey) onDirectionChange(value);
  }
  const onSurfaceError = () => { if (mounted.current && latestKey.current === renderKey) setSurfaceState({ key: renderKey, status: "error" }); };
  function camera(command: Omit<Extract<OnayMapCameraCommand, { kind: "fit" }>, "sequence"> | Omit<Extract<OnayMapCameraCommand, { kind: "zoom" }>, "sequence">) {
    if (!mounted.current || latestKey.current !== renderKey || !canRender || phase !== "ready") return;
    setCameraState({ key: renderKey, command: { ...command, sequence: ++sequence.current } });
  }
  async function recenter() {
    if (!mounted.current || latestKey.current !== renderKey || !requestCurrentPosition || !canRender || phase !== "ready" || disabled || gpsFlight.current) return;
    gpsFlight.current = true;
    const key = renderKey;
    setGps({ key, result: { status: "loading" } });
    try {
      const result = await requestCurrentPosition();
      if (!mounted.current || latestKey.current !== key) return;
      if (result.status === "stale") { setGps({ key, result: { status: "error" } }); return; }
      if (result.status === "located" && (!isMapCoordinate(result.position) || !Number.isFinite(result.position.timestamp) || result.position.timestamp <= 0)) { setGps({ key, result: { status: "error" } }); return; }
      setGps({ key, result });
      if (result.status === "located") setCameraState({ key, command: { kind: "center", position: result.position, sequence: ++sequence.current } });
    } catch { if (mounted.current && latestKey.current === key) setGps({ key, result: { status: "error" } }); }
    finally { gpsFlight.current = false; }
  }
  const buttonStyle = { minWidth: ONAY_MAP_MIN_TOUCH_TARGET, minHeight: ONAY_MAP_MIN_TOUCH_TARGET, backgroundColor: palette.cardRaised, borderColor: palette.border };
  const gpsLabel = currentGps?.status === "loading" ? copy.gpsLoading : currentGps?.status === "denied" ? copy.gpsDenied
    : currentGps?.status === "located" ? copy.gpsReady : currentGps ? copy.gpsError : "";
  return <View testID="onay-interactive-map" style={[styles.root, { backgroundColor: palette.card, borderColor: palette.border }]}>
    {model.route ? <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{model.route.name}</Text> : null}
    <View style={styles.directions}>{(["a_to_b", "b_to_a"] as DriverDirection[]).map(value => <Pressable key={value} testID={`onay-map-direction-${value}`}
      accessibilityRole="button" accessibilityState={{ selected: direction === value, disabled }} disabled={disabled}
      onPress={() => chooseDirection(value)} style={[styles.button, buttonStyle, { flex: 1 }]}>
      <Text style={{ color: direction === value ? palette.accent : palette.text }}>{value === "a_to_b" ? copy.directionForward : copy.directionReverse}</Text>
    </Pressable>)}</View>
    <View style={[styles.viewport, { backgroundColor: palette.background }]}>
      {canRender && phase !== "error" ? <MapBoundary key={renderKey} onError={onSurfaceError}>
        <Suspense fallback={<ActivityIndicator accessibilityLabel={copy.loading} color={palette.accent}/>}>
          <Surface model={model} provider={provider!} palette={palette} loadingLabel={copy.loading} unavailableLabel={copy.notNativeCapable} cameraCommand={cameraCommand}
            userPosition={currentGps?.status === "located" ? currentGps.position : null} onStopPress={selectStop}
            onReady={() => { if (mounted.current && latestKey.current === renderKey) setSurfaceState({ key: renderKey, status: "ready" }); }} onError={onSurfaceError}/>
        </Suspense>
      </MapBoundary> : null}
      {stateLabel ? <View pointerEvents="none" style={[styles.state, { backgroundColor: palette.overlay }]}>
        <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>{stateLabel}</Text>
      </View> : null}
    </View>
    {model.schematic.features.length > 0 && canRender ? <Text style={[styles.hint, { color: palette.muted }]}>{copy.routeSchematic}</Text> : null}
    <View style={styles.controls}>
      <Pressable testID="onay-map-recenter" accessibilityRole="button" accessibilityLabel={copy.recenter} accessibilityState={{ disabled: !canRender || phase !== "ready" || disabled || !requestCurrentPosition || currentGps?.status === "loading" }}
        disabled={!canRender || phase !== "ready" || disabled || !requestCurrentPosition || currentGps?.status === "loading"} onPress={() => { void recenter(); }} style={[styles.button, buttonStyle]}><Text style={{ color: palette.text }}>⌖</Text></Pressable>
      {([1, -1] as const).map(delta => <Pressable key={delta} accessibilityRole="button" accessibilityLabel={delta === 1 ? copy.zoomIn : copy.zoomOut}
        accessibilityState={{ disabled: !canRender || phase !== "ready" }} disabled={!canRender || phase !== "ready"} onPress={() => camera({ kind: "zoom", delta })} style={[styles.button, buttonStyle]}><Text style={{ color: palette.text }}>{delta === 1 ? "+" : "−"}</Text></Pressable>)}
      <Pressable accessibilityRole="button" accessibilityLabel={copy.fitRoute} disabled={!canRender || phase !== "ready"} accessibilityState={{ disabled: !canRender || phase !== "ready" }} onPress={() => camera({ kind: "fit" })} style={[styles.button, buttonStyle]}><Text style={{ color: palette.text }}>↔</Text></Pressable>
      {phase === "error" || offline || routeStatus === "error" ? <Pressable accessibilityRole="button" accessibilityLabel={copy.retry} disabled={offline || disabled} accessibilityState={{ disabled: offline || disabled }}
        onPress={() => { if (mounted.current && latestKey.current === renderKey && !offline && !disabled) { setAttempt(value => value + 1); onRetry?.(); } }} style={[styles.button, buttonStyle]}><Text style={{ color: palette.text }}>{copy.retry}</Text></Pressable> : null}
    </View>
    {gpsLabel ? <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: currentGps?.status === "located" ? palette.muted : palette.error }]}>{gpsLabel}</Text> : null}
    {!model.selectionValid && model.route ? <Text style={[styles.hint, { color: palette.error }]}>{copy.stopUnavailable}</Text> : null}
    <Text accessibilityRole="header" style={[styles.hint, { color: palette.muted }]}>{copy.listLabel}</Text>
    <View style={styles.controls}>{roles.map(value => <Pressable key={value} accessibilityRole="button" accessibilityLabel={roleLabel(value)} accessibilityState={{ selected: role === value, disabled }} disabled={disabled}
      onPress={() => { if (mounted.current && latestKey.current === renderKey && !disabled) setRole(value); }} style={[styles.button, buttonStyle]}><Text style={{ color: role === value ? palette.accent : palette.text }}>{value}</Text></Pressable>)}</View>
    {model.stops.map(stop => <Pressable key={stop.id} testID={`onay-map-stop-${stop.id}`} accessibilityRole="button" accessibilityLabel={`${roleLabel(role)}: ${stop.name}`}
      accessibilityState={{ selected: model.selection[role] === stop.id, disabled }} disabled={disabled} onPress={() => selectStop(stop.id)} style={[styles.stop, buttonStyle]}>
      <Text style={{ flex: 1, color: palette.text }}>{stop.name}</Text><Text style={{ color: palette.accent }}>{roles.filter(value => model.selection[value] === stop.id).join(" / ")}</Text>
    </Pressable>)}
    {provider ? <View style={styles.controls}>{getMapProviderAttributions(provider).map(attribution => <Pressable key={attribution.url}
      testID={`onay-map-attribution-${attribution.text}`} accessibilityRole="link" accessibilityLabel={`${copy.attributionLabel}: ${attribution.text}`} style={styles.attribution}
      onPress={() => { if (mounted.current && latestKey.current === renderKey) void Linking.openURL(attribution.url).catch(() => {}); }}>
      <Text style={{ color: palette.muted, textDecorationLine: "underline" }}>{attribution.text}</Text></Pressable>)}</View> : null}
  </View>;
}
const styles = StyleSheet.create({
  root: { borderWidth: 1, borderRadius: 24, overflow: "hidden", padding: 12, gap: 10 }, title: { fontSize: 18, fontWeight: "700" },
  directions: { flexDirection: "row", gap: 8 }, controls: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  viewport: { height: 320, borderRadius: 18, overflow: "hidden" }, state: { position: "absolute", top: 12, left: 12, right: 12, padding: 12, borderRadius: 12 },
  hint: { fontSize: 13, lineHeight: 19 }, stop: { borderWidth: 1, borderRadius: 14, padding: 12, flexDirection: "row", gap: 8, alignItems: "center" }, attribution: { minHeight: 48, justifyContent: "center" },
});
