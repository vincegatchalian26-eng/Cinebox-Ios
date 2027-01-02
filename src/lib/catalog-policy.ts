export const EXCLUDED_LANGUAGE_CODES = new Set([
  "as",
  "bho",
  "bn",
  "brx",
  "doi",
  "gu",
  "hi",
  "kn",
  "kok",
  "ks",
  "mai",
  "ml",
  "mni",
  "mr",
  "ne",
  "or",
  "pa",
  "sa",
  "sat",
  "sd",
  "ta",
  "te",
  "ur",
]);

export const EXCLUDED_COUNTRY_CODES = new Set(["IN"]);

export interface CatalogPolicySubject {
  language?: string | null;
  originalLanguage?: string | null;
  originCountries?: string[] | null;
  originalCountries?: string[] | null;
}

function normalizedLanguage(value?: string | null): string {
  return (value || "").trim().toLowerCase().split(/[-_]/)[0];
}

export function isExcludedCatalogTitle(subject?: CatalogPolicySubject | null): boolean {
  if (!subject) return false;
  const language = normalizedLanguage(subject.language || subject.originalLanguage);
  if (language && EXCLUDED_LANGUAGE_CODES.has(language)) return true;
  const countries = [...(subject.originCountries || []), ...(subject.originalCountries || [])];
  return countries.some((country) => EXCLUDED_COUNTRY_CODES.has(String(country).trim().toUpperCase()));
}
