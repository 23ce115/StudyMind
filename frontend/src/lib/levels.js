const TITLES = ["Fresher", "Note Taker", "Quick Learner", "Scholar", "Topper", "Ace", "Mastermind", "Legend"];

/** Level n needs n * 150 XP to clear. */
export function levelInfo(xp = 0) {
  let level = 1;
  let rest = xp;
  let need = 150;
  while (rest >= need) {
    rest -= need;
    level++;
    need = level * 150;
  }
  return { level, into: rest, need, pct: (rest / need) * 100, title: TITLES[Math.min(level - 1, TITLES.length - 1)] };
}
