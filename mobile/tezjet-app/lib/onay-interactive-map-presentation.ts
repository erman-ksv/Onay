import { onayDark } from "./onay-auth-ui.ts";

export type OnayMapLanguage = "ru" | "kk" | "uz";
export const ONAY_MAP_MIN_TOUCH_TARGET = 48;

const ru = {
  providerUnavailable: "Карта пока недоступна. Выберите остановку из списка.",
  notNativeCapable: "Карта недоступна в этой версии приложения. Выберите остановку из списка.",
  loading: "Загружаем карту…",
  error: "Не удалось загрузить карту. Вы можете выбрать остановку из списка.",
  offline: "Нет подключения. Вы можете выбрать остановку из списка.",
  noRoute: "Выберите маршрут, чтобы увидеть остановки.",
  noGeometry: "Для этого маршрута нет точек на карте. Выберите остановку из списка.",
  gpsLoading: "Определяем местоположение…",
  gpsDenied: "Нет доступа к местоположению. Вы можете выбрать остановку из списка.",
  gpsError: "Не удалось определить местоположение. Попробуйте ещё раз.",
  gpsReady: "Местоположение определено",
  recenter: "Моё местоположение",
  retry: "Повторить",
  zoomIn: "Увеличить карту",
  zoomOut: "Уменьшить карту",
  fitRoute: "Показать остановки маршрута",
  routeSchematic: "Линия между остановками · не дорожный маршрут",
  listLabel: "Остановки маршрута",
  selectPickup: "Выбрать место посадки",
  selectDestination: "Выбрать назначение",
  selectIntermediate: "Выбрать остановку C",
  selectStop: "Выбрать остановку",
  directionForward: "Направление A → B",
  directionReverse: "Направление B → A",
  selected: "Выбрано",
  unavailable: "Недоступно",
  routeChanged: "Маршрут изменился. Выберите остановки снова.",
  stopUnavailable: "Эта остановка недоступна для выбранного направления.",
  attributionLabel: "Источник карты",
} as const;

export type OnayMapCopy = { readonly [K in keyof typeof ru]: string };

const copy: Readonly<Record<OnayMapLanguage, Readonly<OnayMapCopy>>> = Object.freeze({
  ru: Object.freeze(ru),
  kk: Object.freeze({
    providerUnavailable: "Карта әзірге қолжетімсіз. Аялдаманы тізімнен таңдаңыз.",
    notNativeCapable: "Қолданбаның бұл нұсқасында карта қолжетімсіз. Аялдаманы тізімнен таңдаңыз.",
    loading: "Карта жүктелуде…",
    error: "Картаны жүктеу мүмкін болмады. Аялдаманы тізімнен таңдауға болады.",
    offline: "Байланыс жоқ. Аялдаманы тізімнен таңдауға болады.",
    noRoute: "Аялдамаларды көру үшін бағытты таңдаңыз.",
    noGeometry: "Бұл бағыттың картада нүктелері жоқ. Аялдаманы тізімнен таңдаңыз.",
    gpsLoading: "Орналасқан жер анықталуда…",
    gpsDenied: "Орналасқан жерге қолжетімділік жоқ. Аялдаманы тізімнен таңдауға болады.",
    gpsError: "Орналасқан жерді анықтау мүмкін болмады. Қайталап көріңіз.",
    gpsReady: "Орналасқан жер анықталды",
    recenter: "Менің орналасқан жерім",
    retry: "Қайталау",
    zoomIn: "Картаны үлкейту",
    zoomOut: "Картаны кішірейту",
    fitRoute: "Бағыт аялдамаларын көрсету",
    routeSchematic: "Аялдамалар арасындағы сызық · жол бағыты емес",
    listLabel: "Бағыт аялдамалары",
    selectPickup: "Отыру орнын таңдау",
    selectDestination: "Баратын жерді таңдау",
    selectIntermediate: "C аялдамасын таңдау",
    selectStop: "Аялдаманы таңдау",
    directionForward: "A → B бағыты",
    directionReverse: "B → A бағыты",
    selected: "Таңдалған",
    unavailable: "Қолжетімсіз",
    routeChanged: "Бағыт өзгерді. Аялдамаларды қайта таңдаңыз.",
    stopUnavailable: "Бұл аялдама таңдалған бағытта қолжетімсіз.",
    attributionLabel: "Карта дереккөзі",
  }),
  uz: Object.freeze({
    providerUnavailable: "Xarita hozircha mavjud emas. Bekatni ro‘yxatdan tanlang.",
    notNativeCapable: "Ilovaning bu versiyasida xarita mavjud emas. Bekatni ro‘yxatdan tanlang.",
    loading: "Xarita yuklanmoqda…",
    error: "Xaritani yuklab bo‘lmadi. Bekatni ro‘yxatdan tanlashingiz mumkin.",
    offline: "Ulanish yo‘q. Bekatni ro‘yxatdan tanlashingiz mumkin.",
    noRoute: "Bekatlarni ko‘rish uchun yo‘nalishni tanlang.",
    noGeometry: "Bu yo‘nalishning xaritada nuqtalari yo‘q. Bekatni ro‘yxatdan tanlang.",
    gpsLoading: "Joylashuv aniqlanmoqda…",
    gpsDenied: "Joylashuvga ruxsat yo‘q. Bekatni ro‘yxatdan tanlashingiz mumkin.",
    gpsError: "Joylashuvni aniqlab bo‘lmadi. Qayta urinib ko‘ring.",
    gpsReady: "Joylashuv aniqlandi",
    recenter: "Mening joylashuvim",
    retry: "Qayta urinish",
    zoomIn: "Xaritani kattalashtirish",
    zoomOut: "Xaritani kichraytirish",
    fitRoute: "Yo‘nalish bekatlarini ko‘rsatish",
    routeSchematic: "Bekatlar orasidagi chiziq · yo‘l yo‘nalishi emas",
    listLabel: "Yo‘nalish bekatlari",
    selectPickup: "Chiqish joyini tanlash",
    selectDestination: "Borish joyini tanlash",
    selectIntermediate: "C bekatini tanlash",
    selectStop: "Bekatni tanlash",
    directionForward: "A → B yo‘nalishi",
    directionReverse: "B → A yo‘nalishi",
    selected: "Tanlangan",
    unavailable: "Mavjud emas",
    routeChanged: "Yo‘nalish o‘zgardi. Bekatlarni qayta tanlang.",
    stopUnavailable: "Bu bekat tanlangan yo‘nalishda mavjud emas.",
    attributionLabel: "Xarita manbasi",
  }),
});

/** Only fixed interface copy. API stop names and provider credit stay untouched. */
export function getOnayMapCopy(language: OnayMapLanguage): Readonly<OnayMapCopy> {
  return copy[language];
}

export type OnayInteractiveMapPalette = Readonly<{
  background: string; card: string; cardRaised: string; border: string;
  text: string; muted: string; accent: string; accentText: string;
  error: string; overlay: string; routeLine: string; markerStroke: string;
}>;

const dark: OnayInteractiveMapPalette = Object.freeze({
  background: onayDark.background, card: onayDark.card, cardRaised: onayDark.cardRaised,
  border: onayDark.border, text: onayDark.text, muted: onayDark.muted,
  accent: onayDark.accent, accentText: onayDark.accentInk,
  error: onayDark.danger, overlay: onayDark.card,
  routeLine: onayDark.accent, markerStroke: onayDark.accent,
});
const light: OnayInteractiveMapPalette = Object.freeze({
  background: "#f1f7f3", card: "#ffffff", cardRaised: "#e6f0ea", border: "#d3e3d9",
  text: "#0a1d15", muted: "#536c60", accent: onayDark.accent, accentText: onayDark.accentInk,
  error: "#9f2332", overlay: "#ffffff", routeLine: "#237a20", markerStroke: "#237a20",
});

/** Solid overlays preserve contrast independently of the chosen map style. */
export function onayInteractiveMapPalette(theme: "light" | "dark"): OnayInteractiveMapPalette {
  return theme === "light" ? light : dark;
}
