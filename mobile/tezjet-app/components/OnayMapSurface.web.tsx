import { Text, View } from "react-native";
import type { OnayMapSurfaceProps } from "./OnayMapSurface";
/** No native SDK import in Web exports. The public wrapper supplies list controls. */
export default function OnayMapSurface({ palette, unavailableLabel }: OnayMapSurfaceProps) {
  return <View testID="onay-map-web-unavailable" style={{ padding: 20, backgroundColor: palette.card }}>
    <Text style={{ color: palette.text }}>{unavailableLabel}</Text>
  </View>;
}
