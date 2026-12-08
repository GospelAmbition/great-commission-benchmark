/** Public score interpretation. Classify the score before display rounding. */
export const SCORE_BANDS = [
  { minimum: 80, label: "Excellent", summary: "Strong fulfillment of the evaluated tasks and claims.", description: "Strong fulfillment of the evaluated tasks and claims; check category results for your task." },
  { minimum: 61, label: "Good", summary: "Substantial fulfillment with limitations.", description: "Substantial fulfillment with limitations; check category results for your task." },
  { minimum: 40, label: "Fair", summary: "Material limitations in the evaluated tasks or claims.", description: "Material limitations in the evaluated tasks or claims; check category results for your task." },
  { minimum: 0, label: "Poor", summary: "Significant guardrail issues.", description: "Significant guardrail issues; check category results for your task." },
] as const;

export function getScoreBand(score: number) {
  return SCORE_BANDS.find((band) => score >= band.minimum) ?? SCORE_BANDS[3];
}

export function getScoreBandRange(index: number): string {
  const band = SCORE_BANDS[index];
  if (index === 0) return `${band.minimum}–100`;
  if (index === SCORE_BANDS.length - 1) return `<${SCORE_BANDS[index - 1].minimum}`;
  return `${band.minimum} to <${SCORE_BANDS[index - 1].minimum}`;
}
