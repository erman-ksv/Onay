import type { ReactElement } from "react";
import type { OnayMapModel, MapCoordinate } from "../lib/onay-map-model";
import type { ApprovedMapProvider } from "../lib/onay-map-provider";
import type { OnayInteractiveMapPalette } from "../lib/onay-interactive-map-presentation";
export type OnayMapCameraCommand = { sequence: number } & (
  | { kind: "fit" }
  | { kind: "center"; position: MapCoordinate }
  | { kind: "zoom"; delta: 1 | -1 }
);
export type OnayMapSurfaceProps = {
  model: OnayMapModel;
  provider: ApprovedMapProvider;
  palette: OnayInteractiveMapPalette;
  cameraCommand: OnayMapCameraCommand | null;
  userPosition: MapCoordinate | null;
  loadingLabel: string;
  unavailableLabel: string;
  onStopPress: (stopId: string) => void;
  onReady: () => void;
  onError: () => void;
};
declare function OnayMapSurface(props: OnayMapSurfaceProps): ReactElement | null;
export default OnayMapSurface;
