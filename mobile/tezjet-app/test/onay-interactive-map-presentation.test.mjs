import test from "node:test";
import assert from "node:assert/strict";
import {
  getOnayMapCopy, onayInteractiveMapPalette, ONAY_MAP_MIN_TOUCH_TARGET,
} from "../lib/onay-interactive-map-presentation.ts";
import { onayDark } from "../lib/onay-auth-ui.ts";

const required = [
  "providerUnavailable", "notNativeCapable", "loading", "error", "offline", "noRoute", "noGeometry",
  "gpsLoading", "gpsDenied", "gpsError", "gpsReady", "recenter", "retry", "zoomIn", "zoomOut", "fitRoute",
  "routeSchematic", "listLabel", "selectPickup", "selectDestination", "selectIntermediate", "selectStop",
  "directionForward", "directionReverse", "selected", "unavailable", "routeChanged", "stopUnavailable", "attributionLabel",
];

test("every map state and accessible action has explicit RU, KK and UZ copy", () => {
  for (const language of ["ru", "kk", "uz"]) {
    const copy = getOnayMapCopy(language);
    assert.deepEqual(Object.keys(copy).sort(), [...required].sort());
    for (const key of required) {
      assert.equal(typeof copy[key], "string", `${language}.${key}`);
      assert.ok(copy[key].trim().length > 0, `${language}.${key}`);
      assert.doesNotMatch(copy[key], /https?:|MapLibre|SDK|API|token|billing|versionCode|native|undefined/i);
    }
    assert.notEqual(copy.loading, copy.gpsLoading);
    assert.notEqual(copy.providerUnavailable, copy.error);
    assert.notEqual(copy.noRoute, copy.noGeometry);
    assert.notEqual(copy.gpsDenied, copy.gpsError);
    assert.notEqual(copy.directionForward, copy.directionReverse);
    assert.match(copy.directionForward, /A → B/);
    assert.match(copy.directionReverse, /B → A/);
    for (const other of ["ru", "kk", "uz"].filter(value => value !== language)) {
      for (const key of required) assert.notEqual(copy[key], getOnayMapCopy(other)[key], `${language}/${other}.${key}`);
    }
  }
});

test("unavailable map and denied GPS retain a truthful stop-list fallback in each language", () => {
  for (const [language, list] of [["ru", /из списка/], ["kk", /тізімнен/], ["uz", /ro‘yxatdan/]]) {
    const copy = getOnayMapCopy(language);
    for (const key of ["providerUnavailable", "notNativeCapable", "error", "offline", "noGeometry", "gpsDenied"]) {
      assert.match(copy[key], list, `${language}.${key} must explain the remaining selection path`);
    }
    assert.doesNotMatch(Object.values(copy).join(" "), /ETA|₸|UZS|км|\d+ мин|водитель едет|driver.*online/i);
  }
  assert.equal(getOnayMapCopy("ru").recenter, "Моё местоположение");
  assert.equal(getOnayMapCopy("kk").recenter, "Менің орналасқан жерім");
  assert.equal(getOnayMapCopy("uz").recenter, "Mening joylashuvim");
  assert.match(getOnayMapCopy("ru").routeSchematic, /не дорожный маршрут/);
  assert.match(getOnayMapCopy("kk").routeSchematic, /жол бағыты емес/);
  assert.match(getOnayMapCopy("uz").routeSchematic, /yo‘l yo‘nalishi emas/);
});

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(value => Number.parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test("ONAY map controls preserve branding, solid overlays and readable light/dark state contrast", () => {
  assert.equal(ONAY_MAP_MIN_TOUCH_TARGET, 48);
  for (const theme of ["light", "dark"]) {
    const palette = onayInteractiveMapPalette(theme);
    for (const value of Object.values(palette)) assert.match(value, /^#[0-9a-f]{6}$/i);
    assert.equal(palette.accent, onayDark.accent);
    assert.equal(palette.accentText, onayDark.accentInk);
    assert.equal(palette.overlay, palette.card, "Overlay must not depend on imagery underneath");
    for (const background of [palette.overlay, palette.cardRaised]) {
      for (const ink of [palette.text, palette.muted, palette.error]) {
        assert.ok(contrast(ink, background) >= 4.5, `${theme}: ${ink} on ${background} normal-text contrast`);
      }
    }
    assert.ok(contrast(palette.accentText, palette.accent) >= 4.5);
    assert.ok(contrast(palette.markerStroke, palette.card) >= 3);
  }
  const dark = onayInteractiveMapPalette("dark");
  for (const key of ["background", "card", "cardRaised", "border", "text", "muted", "accent"]) assert.equal(dark[key], onayDark[key]);
  assert.equal(onayInteractiveMapPalette("light").background, "#f1f7f3");
});

test("copy and theme data cannot be mutated by one mounted map and leak into another", () => {
  for (const language of ["ru", "kk", "uz"]) {
    const copy = getOnayMapCopy(language);
    const expected = copy.providerUnavailable;
    assert.throws(() => { copy.providerUnavailable = "invented map success"; }, TypeError);
    assert.equal(getOnayMapCopy(language).providerUnavailable, expected);
  }
  for (const theme of ["light", "dark"]) {
    const palette = onayInteractiveMapPalette(theme);
    assert.throws(() => { palette.text = "#ffffff"; }, TypeError);
    assert.equal(onayInteractiveMapPalette(theme).text, palette.text);
  }
});
