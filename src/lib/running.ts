/**
 * Lee el CSV exportado desde Numbers (src/data/running.csv) y calcula las estadísticas.
 *
 * Formato esperado (separado por ";", tal cual sale de Numbers en español):
 *   Fecha;Tiempo;Distancia (km);kcal quemadas;Ritmo promedio /km
 *   18 de enero de 2026;19min 13s;2,57;196;7,28
 *
 * Para actualizar la web: exporta la tabla de Numbers a CSV y sustituye src/data/running.csv.
 */
import csv from "@/data/running.csv?raw";

export interface Run {
  date: Date;
  /** "2026-01-18" */
  iso: string;
  seconds: number;
  km: number;
  /** null si no se apuntaron (0 o vacío en el CSV) */
  kcal: number | null;
  /** segundos por km, calculado a partir de tiempo y distancia */
  pace: number;
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
export const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const pad = (n: number) => String(n).padStart(2, "0");
const num = (s: string) => parseFloat(s.trim().replace(/\./g, "").replace(",", "."));

/** "18 de enero de 2026", "18/01/2026" o "2026-01-18" */
function parseDate(s: string): Date | null {
  s = s.trim().toLowerCase();
  let m = s.match(/^(\d{1,2}) de ([a-záéíóú]+) de (\d{4})$/);
  if (m) {
    const month = MONTHS.indexOf(m[2]);
    if (month >= 0) return new Date(Date.UTC(+m[3], month, +m[1]));
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return new Date(Date.UTC(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]));
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return null;
}

/** "1h 2min 3s", "19min 13s", "25min", "0:28:14" o "28:14" */
function parseTime(s: string): number {
  s = s.trim();
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(":").reduce((a, x) => a * 60 + +x, 0);
  const h = s.match(/(\d+)\s*h/), mi = s.match(/(\d+)\s*min/), se = s.match(/(\d+)\s*s(?![a-z])/);
  return (h ? +h[1] * 3600 : 0) + (mi ? +mi[1] * 60 : 0) + (se ? +se[1] : 0);
}

export function parseRuns(text: string): Run[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const runs: Run[] = [];
  for (const line of lines.slice(1)) {
    const [f, t, d, k] = line.split(";");
    const date = parseDate(f ?? "");
    const seconds = parseTime(t ?? "");
    const km = num(d ?? "");
    if (!date || !(seconds > 0) || !(km > 0)) continue;
    const kcal = num(k ?? "");
    runs.push({
      date,
      iso: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
      seconds,
      km,
      kcal: kcal > 0 ? kcal : null,
      pace: seconds / km,
    });
  }
  return runs.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/* ---------- formatos ---------- */

export const fmtKm = (km: number, dec = 1) =>
  km.toLocaleString("es-ES", { minimumFractionDigits: dec, maximumFractionDigits: dec });

/** 448 -> "7:28" */
export function fmtPace(sec: number): string {
  const t = Math.round(sec);
  return `${Math.floor(t / 60)}:${pad(t % 60)}`;
}

/** 1153 -> "19:13", 4000 -> "1:06:40" */
export function fmtDuration(sec: number): string {
  const t = Math.round(sec), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** 37800 -> "10 h 30 min" */
export function fmtHours(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export const fmtDate = (r: Run) => `${r.date.getUTCDate()} ${MONTHS_SHORT[r.date.getUTCMonth()]}`;

/* ---------- estadísticas ---------- */

const DAY = 86400000;

/** Lunes de la semana de una fecha (UTC) */
function monday(d: Date): number {
  const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return t - ((d.getUTCDay() + 6) % 7) * DAY;
}

export function getStats(runs: Run[]) {
  const year = runs.length ? runs[runs.length - 1].date.getUTCFullYear() : new Date().getFullYear();
  const yearRuns = runs.filter((r) => r.date.getUTCFullYear() === year);

  const totalKm = yearRuns.reduce((a, r) => a + r.km, 0);
  const totalSec = yearRuns.reduce((a, r) => a + r.seconds, 0);
  const withKcal = yearRuns.filter((r) => r.kcal !== null);
  const totalKcal = withKcal.reduce((a, r) => a + (r.kcal ?? 0), 0);

  // km por mes
  const months = MONTHS_SHORT.map((label, i) => {
    const rs = yearRuns.filter((r) => r.date.getUTCMonth() === i);
    return { label, km: rs.reduce((a, r) => a + r.km, 0), count: rs.length };
  });

  // récords
  const longest = yearRuns.reduce<Run | null>((b, r) => (!b || r.km > b.km ? r : b), null);
  const fastest = yearRuns.reduce<Run | null>((b, r) => (!b || r.pace < b.pace ? r : b), null);
  const longRuns = yearRuns.filter((r) => r.km >= 5);
  const fastest5k = longRuns.reduce<Run | null>((b, r) => (!b || r.pace < b.pace ? r : b), null);
  const longestTime = yearRuns.reduce<Run | null>((b, r) => (!b || r.seconds > b.seconds ? r : b), null);

  // racha: semanas seguidas (hasta la última registrada) con al menos una salida
  const weeks = new Set(yearRuns.map((r) => monday(r.date)));
  let streak = 0, best = 0, cur = 0;
  if (yearRuns.length) {
    const first = monday(yearRuns[0].date), last = monday(yearRuns[yearRuns.length - 1].date);
    for (let w = first; w <= last; w += 7 * DAY) {
      cur = weeks.has(w) ? cur + 1 : 0;
      best = Math.max(best, cur);
    }
    streak = cur;
  }

  // calendario: un cuadrado por día del año, en columnas de semanas (lunes arriba)
  const start = monday(new Date(Date.UTC(year, 0, 1)));
  const end = Date.UTC(year, 11, 31);
  const byDay = new Map<number, number>();
  for (const r of yearRuns) {
    const t = Date.UTC(r.date.getUTCFullYear(), r.date.getUTCMonth(), r.date.getUTCDate());
    byDay.set(t, (byDay.get(t) ?? 0) + r.km);
  }
  const calendar: { t: number; km: number; inYear: boolean; week: number; dow: number }[] = [];
  for (let t = start, i = 0; t <= end; t += DAY, i++) {
    const d = new Date(t);
    calendar.push({ t, km: byDay.get(t) ?? 0, inYear: d.getUTCFullYear() === year, week: Math.floor(i / 7), dow: i % 7 });
  }

  return {
    year,
    runs: yearRuns,
    count: yearRuns.length,
    totalKm,
    totalSec,
    avgKm: yearRuns.length ? totalKm / yearRuns.length : 0,
    avgPace: totalKm ? totalSec / totalKm : 0,
    totalKcal,
    kcalCount: withKcal.length,
    months,
    longest,
    fastest,
    fastest5k,
    longestTime,
    streak,
    bestStreak: best,
    activeWeeks: weeks.size,
    calendar,
  };
}

export const runs = parseRuns(csv);
export const stats = getStats(runs);
