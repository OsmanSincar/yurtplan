export const facilities = ['Yemekhane', 'Kantin', 'Çamaşırhane'] as const;

export type Facility = (typeof facilities)[number];
export type Prediction = {
  zaman: string;
  tahmini_yogunluk: number;
  is_closed: boolean;
};
export type Forecast = {
  tesis: Facility;
  saat_dilimi: string;
  acilis_saatleri: [number, number][];
  simdi: Prediction;
  tahminler: Prediction[];
};

export async function getForecast(
  facility: Facility,
  exams: boolean,
  popularMenu: boolean,
  signal: AbortSignal,
): Promise<Forecast> {
  const query = new URLSearchParams({
    tesis: facility,
    sinav: exams ? '1' : '0',
    menu: popularMenu ? '1' : '0',
  });
  const response = await fetch(`/api/tahminler?${query}`, { signal });
  if (!response.ok) throw new Error(`Tahmin isteği başarısız (${response.status}).`);
  return response.json();
}

export function occupancyStatus(prediction: Prediction) {
  if (prediction.is_closed) return { tone: 'closed', label: 'Kapalı' };
  if (prediction.tahmini_yogunluk >= 70) return { tone: 'high', label: 'Yüksek' };
  if (prediction.tahmini_yogunluk >= 40) return { tone: 'medium', label: 'Orta' };
  return { tone: 'low', label: 'Düşük' };
}

export const dateLabel = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'long',
  weekday: 'long',
});

const clock = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  hour: '2-digit',
  minute: '2-digit',
});

export function timeLabel(instant: string) {
  return clock.format(new Date(instant));
}

export function openingLabel(hour: number) {
  const hours = String(Math.floor(hour)).padStart(2, '0');
  const minutes = String((hour % 1) * 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}
