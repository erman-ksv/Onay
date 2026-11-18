'use strict';

// Compile the actual app and SDK declaration contract without loading native JS,
// writing an application entry, ambient SDK shims, or generating native files.
const path = require('node:path');
const { createRequire } = require('node:module');
const app = path.resolve(process.argv[2] || 'mobile/tezjet-app');
const req = createRequire(path.join(app, 'package.json'));
const ts = req('typescript');
const config = ts.readConfigFile(path.join(app, 'tsconfig.json'), ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, app);
const filename = path.join(app, '.onay-r09-maplibre-contract.tsx');
const source = `
import { Map, Camera, GeoJSONSource, Layer, type CameraRef, type InitialViewState, type GeoJSONSourceProps, type MapProps } from '@maplibre/maplibre-react-native';
import type { ComponentProps } from 'react';
const bounds:[number,number,number,number]=[60,39,61,40];
const padding={top:20,right:20,bottom:20,left:20};
const initial:InitialViewState={bounds,padding,zoom:10};
declare const camera:CameraRef;
camera.fitBounds(bounds,{padding,duration:0});
camera.flyTo({center:[60,40],zoom:12,duration:0});
void camera.setStop({center:[60,40],zoom:12});
const onPress:NonNullable<GeoJSONSourceProps['onPress']>=event=>{event.stopPropagation();void event.nativeEvent.features;};
const circle:ComponentProps<typeof Layer>={id:'stops',type:'circle',paint:{'circle-color':'#166534','circle-radius':8}};
const line:ComponentProps<typeof Layer>={id:'route',type:'line',paint:{'line-color':'#166534','line-width':3}};
const props:MapProps={mapStyle:{version:8,sources:{},layers:[]},dragPan:true,touchZoom:true,attribution:true};
const view=<Map {...props}><Camera initialViewState={initial}/><GeoJSONSource id='stops' data={{type:'FeatureCollection',features:[]}} onPress={onPress}><Layer {...circle}/><Layer {...line}/></GeoJSONSource></Map>;
// The values above are compile-only fixtures, never operational stop coordinates.
// @ts-expect-error v11 exports Map, not the legacy MapView name.
import { MapView } from '@maplibre/maplibre-react-native';
// @ts-expect-error v11 uses setStop, not the legacy setCamera API.
camera.setCamera({centerCoordinate:[60,40]});
// @ts-expect-error v11 bounds are a flat [west,south,east,north] tuple.
camera.fitBounds([[60,39],[61,40]]);
// @ts-expect-error v11 padding is an inset object, not a scalar.
camera.fitBounds(bounds,{padding:20});
void view;
`;
const host = ts.createCompilerHost(parsed.options);
const read = host.readFile.bind(host), exists = host.fileExists.bind(host);
host.readFile = file => file === filename ? source : read(file);
host.fileExists = file => file === filename || exists(file);
const program = ts.createProgram([...parsed.fileNames, filename], { ...parsed.options, noEmit: true }, host);
const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
if (diagnostics.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: file => file, getCurrentDirectory: () => app, getNewLine: () => '\n',
  }));
  process.exitCode = 1;
} else {
  console.log('PASS full application TypeScript and actual MapLibre 11.5.1 positive/negative declaration contract');
}
