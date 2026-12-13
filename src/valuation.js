'use strict';
// Indicative valuation multiples (adapted from published small-business deal averages, adjusted for Egypt) + price rating suggestion.
const BASE = { food: 2.2, retail: 2.2, services: 2.6, manufacturing: 2.9, trading: 2.4, health: 3.0, education: 2.6, digital: 3.0 };
function valuate({ slug, dep = 'own', docs = 'mid', recur = 'low', trend = 'flat', years = 0 }) {
  if (!BASE[slug]) return null;
  let mu = BASE[slug] + (dep === 'abs' ? 0.3 : -0.3) + { high: 0.3, mid: 0, low: -0.5 }[docs] + (recur === 'high' ? 0.4 : 0) + { up: 0.3, flat: 0, down: -0.4 }[trend] + (years >= 5 ? 0.2 : years < 2 ? -0.3 : 0);
  mu = Math.min(4.2, Math.max(1.4, mu)); return { mu, lo: mu - 0.4, hi: mu + 0.4 };
}
// Suggested rating from price ÷ net profit versus the fair band. The admin confirms or overrides it.
function suggestRating(l) {
  if (!l.annual_net_profit_egp || l.annual_net_profit_egp <= 0 || !l.asking_price_egp) return null;
  const v = valuate({ slug: l.slug, dep: l.owner_dependent === 0 ? 'abs' : 'own', years: l.years_operating || 0 }); if (!v) return null;
  const m = l.asking_price_egp / l.annual_net_profit_egp;
  const rating = m > v.hi ? 'expensive' : m >= v.lo ? 'fair' : m >= v.lo * 0.7 ? 'bargain' : 'underpriced';
  return { rating, m, lo: v.lo, hi: v.hi };
}
module.exports = { BASE, valuate, suggestRating };
