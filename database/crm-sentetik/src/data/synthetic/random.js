// Mulberry32, with one state per generation. Sampling never touches the system clock.
export function seededRandom(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new TypeError('Seed, 32 bit işaretsiz tamsayı olmalıdır.');
  let state = seed;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const pick = (values) => values[int(0, values.length - 1)];
  function shuffle(values) {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
      const other = int(0, index);
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  return { next, int, pick, shuffle };
}

export const id = (prefix, number, width = 4) => prefix + String(number).padStart(width, '0');
export const at = (day, hour, minute = 0) => `${day}T${id('', hour, 2)}:${id('', minute, 2)}:00+03:00`;
export const shiftDay = (day, days) => new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);

export function daysBetween(first, last) {
  const count = Math.round((Date.parse(last) - Date.parse(first)) / 86400000) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, index) => shiftDay(first, index));
}
