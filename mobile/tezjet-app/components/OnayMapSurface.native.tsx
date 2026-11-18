import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, View } from "react-native";
import type { CameraRef, MapRef } from "@maplibre/maplibre-react-native";
import { isValidatedMapProvider } from "../lib/onay-map-provider";
import { isMapCoordinate, mapStopIdFromPress } from "../lib/onay-map-model";
import type { OnayMapSurfaceProps } from "./OnayMapSurface";

/** Load native code only after the separate provider approval boundary passes. */
function loadRenderer() {
  return import("@maplibre/maplibre-react-native").then(({ Map, Camera, GeoJSONSource, Layer }) => {
    function NativeMap({ model, provider, palette, cameraCommand, userPosition, onStopPress, onReady, onError }: OnayMapSurfaceProps) {
      const camera = useRef<CameraRef>(null), map = useRef<MapRef>(null);
      const commandSequence = useRef(cameraCommand?.sequence);
      commandSequence.current = cameraCommand?.sequence;
      const initialViewState = useMemo(() => {
        const bounds = model.bounds;
        if (bounds && (bounds[0] !== bounds[2] || bounds[1] !== bounds[3])) return { bounds, padding: { top: 40, right: 40, bottom: 40, left: 40 } };
        return { center: model.points.features[0]!.geometry.coordinates, zoom: 14 };
      }, [model.key]);
      useEffect(() => {
        if (!cameraCommand) return;
        let current = true;
        try {
          if (cameraCommand.kind === "center" && isMapCoordinate(cameraCommand.position)) {
            camera.current?.flyTo({ center: [cameraCommand.position.lng, cameraCommand.position.lat], zoom: 15, duration: 300 });
          } else if (cameraCommand.kind === "fit" && model.bounds) {
            if (model.bounds[0] === model.bounds[2] && model.bounds[1] === model.bounds[3]) {
              camera.current?.flyTo({ center: [model.bounds[0], model.bounds[1]], zoom: 14, duration: 300 });
            } else camera.current?.fitBounds(model.bounds, { padding: { top: 40, right: 40, bottom: 40, left: 40 }, duration: 300 });
          } else if (cameraCommand.kind === "zoom") {
            const command = cameraCommand;
            void map.current?.getZoom().then(zoom => {
              if (current && commandSequence.current === command.sequence && Number.isFinite(zoom)) camera.current?.zoomTo(Math.min(19, Math.max(0, zoom + command.delta)), { duration: 150 });
            }).catch(() => { if (current) onError(); });
          }
        } catch { onError(); }
        return () => { current = false; };
      }, [cameraCommand?.sequence]);
      return <Map ref={map} testID="onay-interactive-map-native" style={{ flex: 1 }} mapStyle={provider.styleURL}
        dragPan touchZoom attribution onDidFinishLoadingMap={onReady} onDidFailLoadingMap={onError}>
        <Camera ref={camera} initialViewState={initialViewState}/>
        {model.schematic.features.length ? <GeoJSONSource id="onay-configured-schematic" data={model.schematic}>
          <Layer id="onay-configured-schematic-line" type="line" paint={{ "line-color": palette.routeLine, "line-width": 3, "line-dasharray": [2, 2] }}/>
        </GeoJSONSource> : null}
        <GeoJSONSource id="onay-configured-stops" data={model.points} onPress={event => {
          event.stopPropagation();
          const id = mapStopIdFromPress(event.nativeEvent.features, model);
          if (id) onStopPress(id);
        }}>
          <Layer id="onay-configured-stop-points" type="circle" paint={{
            "circle-radius": ["case", ["get", "selected"], 10, 7], "circle-color": palette.accent,
            "circle-stroke-width": 3, "circle-stroke-color": palette.markerStroke,
          }}/>
          <Layer id="onay-configured-stop-labels" type="symbol" layout={{ "text-field": ["get", "label"], "text-size": 12, "text-offset": [0, 1.5], "text-anchor": "top" }}
            paint={{ "text-color": palette.text, "text-halo-color": palette.card, "text-halo-width": 2 }}/>
        </GeoJSONSource>
        {isMapCoordinate(userPosition) ? <GeoJSONSource id="onay-own-position" data={{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [userPosition.lng, userPosition.lat] } }}>
          <Layer id="onay-own-position-point" type="circle" paint={{ "circle-radius": 7, "circle-color": palette.text, "circle-stroke-color": palette.markerStroke, "circle-stroke-width": 3 }}/>
        </GeoJSONSource> : null}
      </Map>;
    }
    return { default: NativeMap };
  });
}

export default function OnayMapSurface(props: OnayMapSurfaceProps) {
  const Renderer = useMemo(() => lazy(loadRenderer), []);
  if (!isValidatedMapProvider(props.provider) || props.model.status !== "ready") return null;
  return <Suspense fallback={<View accessibilityLabel={props.loadingLabel} style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator color={props.palette.accent}/></View>}>
    <Renderer {...props}/>
  </Suspense>;
}
