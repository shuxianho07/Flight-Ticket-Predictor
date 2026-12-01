import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

export const legacyRoute = 'YYZ-CUN';
const legacy = { id: legacyRoute, label: 'Toronto (YYZ) → Cancún (CUN)', mode: 'legacy-model', scope: 'demo', periods: [] };
const sources = {
  airport: 'https://catalog.data.gov/dataset/consumer-airfare-report-table-1a-all-u-s-airport-pair-markets',
  city: 'https://data.transportation.gov/d/yj5y-b2ir'
};

let catalog;
let lookup;
function load() {
  if (lookup) return;
  const data = Object.entries(sources).flatMap(([scope, sourceUrl]) =>
    JSON.parse(gunzipSync(readFileSync(resolve('FlightApi', 'Data', scope + '-fares.json.gz'))))
      .map(market => ({...market, scope, sourceUrl}))
  );
  lookup = new Map(data.map(m => [m.id.toUpperCase(), m]));
  catalog = [legacy, ...data.map(({id,label,scope,observations}) => ({
    id,label,scope,mode:'historical-benchmark',periods:observations.map(p=>p.period).reverse()
  })).sort((a,b)=>a.label.localeCompare(b.label,'en-US'))];
}
export function listRoutes(){ load(); return catalog; }
export function compare(route, price, period) {
  load();
  const market = lookup.get((route ?? '').trim().toUpperCase());
  if (!market) return [404,{error:'No historical benchmark is available for this route.'}];
  if (typeof price !== 'string' || !/^[+]?(?:\d+\.?\d*|\.\d+)$/.test(price.trim()) || Number(price)<=0 || Number(price)>100000)
    return [400,{error:'Enter a positive one-way fare in USD (up to 100,000).'}];
  const history = market.observations;
  const chosen = period?.trim() ? history.find(o=>o.period===period.toUpperCase()) : history.at(-1);
  if (!chosen) return [404,{error:'No published fare is available for that quarter.'}];
  // Match decimal midpoint-to-even rounding rather than rounding negative ties towards zero.
  const round = (n,d) => {
    const x=Math.abs(n)*10**d, floor=Math.floor(x), fraction=x-floor;
    const rounded=Math.abs(fraction-.5)<1e-8 ? floor+floor%2 : Math.round(x);
    return Math.sign(n)*rounded/10**d;
  };
  const difference = round(Number(price)-chosen.averageFare,2);
  return [200,{route:market.id,label:market.label,currency:'USD',period:chosen.period,averageFare:chosen.averageFare,
    difference,percentageDifference:round(100*difference/chosen.averageFare,1),history,scope:market.scope,sourceUrl:market.sourceUrl}];
}
