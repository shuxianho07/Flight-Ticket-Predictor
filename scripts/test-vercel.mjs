import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import routes from '../api/routes.js';
import benchmark from '../api/benchmark.js';
import predict from '../api/predict.js';

const req = path => new Request('http://localhost'+path);
test('all bundled routes and the separate legacy route', async () => {
    const catalog = await (await routes.fetch()).json();
    assert.equal(catalog.length, 10008);
    assert.deepEqual(catalog.filter(x=>x.mode==='legacy-model').map(x=>x.id),['YYZ-CUN']);
});
test('matches the existing published JFK–LAX benchmark', async () => {
    const response = benchmark.fetch(req('/api/benchmark?route=JFK-LAX&price=450&period=2026-Q1'));
    const result = await response.json();
    assert.equal(response.status,200);
    assert.equal(result.averageFare,508.31);
    assert.equal(result.difference,-58.31);
    assert.equal(result.percentageDifference,-11.5);
    assert.equal(benchmark.fetch(req('/api/benchmark?route=YYZ-YVR&price=450')).status,404);
});
test('real ONNX inference, with a guard against using the model on other routes', async () => {
    const response=await predict.fetch(req('/predict?route=YYZ-CUN&days=78&month=4&price=350'));
    assert.equal(response.status,200);
    const result=await response.json();
    assert.equal(result.decision,'BUY NOW');
    assert.equal(result.confidence,'99.8%');
    assert.equal((await predict.fetch(req('/predict?route=JFK-LAX&days=78&month=4&price=350'))).status,400);
});
test('all-route quote rules handle target, median, ties and insufficient history', async () => {
    const sandbox={window:{}};
    vm.runInNewContext(await readFile(new URL('../FlightApi/wwwroot/fare-guidance.js',import.meta.url),'utf8'), sandbox);
    const e=sandbox.window.flightFareGuidance.evaluate;
    assert.equal(e(450,[390,450,500]).decision,'BUY');
    assert.equal(e(470,[390,450,500]).decision,'WAIT');
    assert.equal(e(470,[390,450,500],500).basis,'target');
    assert.equal(e(470,[],450).decision,'WAIT');
    assert.equal(e(450,[399,500]),null);
    assert.equal(e(450,[399,500,NaN]),null);
    assert.equal(e(0,[399,500,599]),null);
});
