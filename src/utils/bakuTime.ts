import { serverNow } from './serverClock';

const OFFSET_MS = 4 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;

/** "HH:mm" */
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Anın Bakı vaxtı ilə "YYYY-MM-DD" açarı */
export const bakuDateKey = (ms: number = serverNow()): string => new Date(ms + OFFSET_MS).toISOString().slice(0, 10);

/** Anın Bakı vaxtı ilə "HH:mm"-i */
export const bakuTime = (ms: number = serverNow()): string => new Date(ms + OFFSET_MS).toISOString().slice(11, 16);

/** Bakı tarix və saatı → backend üçün yerli vaxt (UTC-yə çevrilmir) */
export const toApiDateTime = (dateKey: string, time: string): string => `${dateKey}T${time}:00`;

/** Günün başlanğıcı və sonu, yerli vaxtla (tarix filtrləri üçün) */
export const dayStart = (dateKey: string): string => toApiDateTime(dateKey, '00:00');
export const dayEnd = (dateKey: string): string => `${dateKey}T23:59:59`;

export const addDays = (dateKey: string, days: number): string =>
  bakuDateKey(Date.parse(`${dateKey}T00:00:00+04:00`) + days * DAY_MS);
