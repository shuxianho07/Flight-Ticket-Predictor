import { compare } from '../lib/fare-markets.js';
export default { fetch(request) {
  const q = new URL(request.url).searchParams;
  const [status,data]=compare(q.get('route'),q.get('price'),q.get('period'));
  return Response.json(data,{status});
}};
