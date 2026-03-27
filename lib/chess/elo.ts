export function calculateExpectedScore(ratingA: number, ratingB: number) {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function calculateElo(
  currentRating: number,
  opponentRating: number,
  score: 0 | 0.5 | 1,
  kFactor = 20,
) {
  const expected = calculateExpectedScore(currentRating, opponentRating);
  return Math.round(currentRating + kFactor * (score - expected));
}
