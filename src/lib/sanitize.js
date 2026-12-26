/** Keeps only plain values from imported data, so a bad backup file cannot crash the app. */
export const flat = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "string" || typeof v === "boolean" || Number.isFinite(v)));
