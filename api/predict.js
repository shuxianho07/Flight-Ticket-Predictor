import { resolve } from 'node:path';
import { InferenceSession, Tensor } from 'onnxruntime-node';

let loading;
const legacyRoute='YYZ-CUN';
const model=()=> loading ??= InferenceSession.create(resolve('FlightApi','flight_model.onnx'), {executionProviders:['cpu']})
  .catch(error=>{loading=undefined;throw error;});

export default {async fetch(request) {
  const q = new URL(request.url).searchParams;
  const route=q.get('route'), destination=q.get('destType');
  if ((route!==null && route.toUpperCase()!==legacyRoute) || (destination!==null && Number(destination)!==2))
    return Response.json({error:'The Buy/Wait demo model supports only Toronto–Cancún.'},{status:400});
  const days=q.get('days'), month=q.get('month'), price=q.get('price');
  const int=s=>s!==null && /^[+-]?\d+$/.test(s.trim());
  const fare=s=>s!==null && /^[+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim());
  if (!int(days) || !int(month) || !fare(price) || +days<0 || +days>365 || +month<1 || +month>12 || +price<=0 || +price>100000)
    return Response.json({error:'Enter a valid price, month and flight date up to 365 days out.'},{status:400});
  try {
    const session=await model();
    const outputs=await session.run({X:new Tensor('float32',Float32Array.of(+days,+month,2,+price),[1,4])});
    const label=Number(outputs.label.data[0]);
    return Response.json({route:legacyRoute,decision:label===1?'BUY NOW':'WAIT',
      confidence:(Math.fround(outputs.probabilities.data[label]*100)).toFixed(1)+'%',
      reasoning:'Experimental model trained on illustrative scenarios and a limited historical reference, not live fare data.'});
  } catch (error) {
    console.error('Flight model inference failed', error);
    return Response.json({error:'The Toronto–Cancún demo is temporarily unavailable.'},{status:503});
  }
}};
