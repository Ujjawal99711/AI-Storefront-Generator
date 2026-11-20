/**
 * Cheap, instant check before spending an LLM call. Shared by client (inline hints)
 * and server (enforcement). The model's own `input_quality` is the second line of defence.
 */
export const MIN_DESCRIPTION = 15;

export type InputVerdict = { ok: true } | { ok: false; message: string };

const VOWELS = /[aeiouy]/i;

function looksLikeGibberish(text: string): boolean {
  const words = text.toLowerCase().match(/[a-zऀ-ॿ]+/g) ?? [];
  if (words.length === 0) return true;
  // Devanagari text: we can't judge it cheaply; let the model decide.
  if (/[ऀ-ॿ]/.test(text)) return false;
  const latin = words.filter((w) => /^[a-z]+$/.test(w));
  if (latin.length === 0) return false;
  const bad = latin.filter(
    (w) =>
      (w.length >= 4 && !VOWELS.test(w)) || // "sdfghjk"
      /(.)\1{3,}/.test(w) || // "aaaaaa"
      /[bcdfghjklmnpqrstvwxz]{5,}/.test(w) || // long consonant runs
      (w.length > 25), // keyboard mash without spaces
  );
  const keyboardRows = /(qwer|wert|asdf|sdfg|dfgh|fghj|zxcv|xcvb|hjkl|uiop)/;
  const mashed = latin.filter((w) => keyboardRows.test(w)).length;
  return bad.length / latin.length >= 0.5 || mashed / latin.length >= 0.5;
}

export function checkDescription(text: string, { required }: { required: boolean }): InputVerdict {
  const t = text.trim();
  if (!t) {
    return required
      ? { ok: false, message: "Tell us in a line what you teach, share or help people with." }
      : { ok: true };
  }
  if (looksLikeGibberish(t)) {
    return {
      ok: false,
      message: "We couldn't make sense of that. Try something like “I teach home workouts to busy working women”.",
    };
  }
  if (required && t.length < MIN_DESCRIPTION) {
    // One word ("yoga") with a real meaning is allowed through; the model will state assumptions.
    if (/^[a-zऀ-ॿ]{3,}$/i.test(t)) return { ok: true };
    return { ok: false, message: "Add a little more, like what you teach and who it's for." };
  }
  return { ok: true };
}
