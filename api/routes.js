import { listRoutes } from '../lib/fare-markets.js';
export default { fetch() {
  return Response.json(listRoutes(), {headers:{'Cache-Control':'public, max-age=3600'}});
}};
