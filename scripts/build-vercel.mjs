import { cpSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
mkdirSync(new URL('dist/', root), { recursive: true });
cpSync(new URL('FlightApi/wwwroot/', root), new URL('dist/', root), { recursive: true });
