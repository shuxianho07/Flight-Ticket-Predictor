const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const context = { window: {} };
runInNewContext(readFileSync(join(__dirname, '../FlightApi/wwwroot/fare-guidance.js'), 'utf8'), context);
const { forQuote, dailyOutcomes } = context.window.flightFareGuidance;
const quote = (date, amount, call) => ({ date, loggedOn: date, amount, call });
const target = { basis: 'target', reference: 50000 };

test('the live median uses the most recently entered price from each earlier day', () => {
    const current = quote('2028-02-28', 60000);
    const history = [
        quote('2028-02-27', 80000), quote('2028-02-25', 40000),
        quote('2028-02-26', 55000), quote('2028-02-26', 50000),
        quote('2028-02-28', 1), quote('2028-03-01', 1)
    ];
    const call = forQuote(current, history, null);
    assert.equal(call.reference, 50000);
    assert.equal(call.count, 3);
    assert.equal(call.decision, 'WAIT');
    assert.equal(forQuote(current, history, 60000).decision, 'BUY');
    assert.equal(forQuote(current, history.slice(0, 2), null), null);
});

test('one call per date uses its saved reference and the first next-day check, including leap day', () => {
    const history = [
        quote('2028-02-28', 50000, target),
        quote('2028-02-28', 60000, target),
        quote('2028-02-29', 44000, { basis: 'median', reference: 45000.5 }),
        quote('2028-02-29', 43000, { basis: 'median', reference: 45000.5 }),
        quote('2028-03-01', 43000)
    ];
    const [buy, wait] = dailyOutcomes(history, '2028-03-01', '2028-03-01');
    assert.equal(wait.date, '2028-02-28');
    assert.equal(wait.decision, 'WAIT');
    assert.equal(wait.amount, 60000);
    assert.equal(wait.nextAmount, 44000);
    assert.equal(buy.decision, 'BUY');
    assert.equal(buy.basis, 'median');
    assert.equal(buy.reference, 45000.5);
    assert.equal(buy.nextAmount, buy.amount);
});

test('late, legacy and later observations cannot fill a missed next-day check', () => {
    const history = [
        quote('2026-12-31', 60000, target),
        { date: '2027-01-01', amount: 30000 },
        { date: '2027-01-01', loggedOn: '2027-01-02', amount: 25000 },
        quote('2027-01-02', 10000)
    ];
    const outcome = day => dailyOutcomes(history, '2027-02-01', day)[0];
    assert.equal(outcome('2026-12-31').due, '2027-01-01');
    assert.equal(outcome('2027-01-01').status, 'pending');
    assert.equal(outcome('2027-01-02').status, 'missed');
    assert.equal(outcome('2027-01-02').nextAmount, null);
});

test('only calls made before departure are scored and future fares stay hidden until observed', () => {
    const history = [
        quote('2027-03-13', 70000, target), quote('2027-03-14', 80000, target),
        quote('2027-03-15', 30000, target)
    ];
    const [pending] = dailyOutcomes(history, '2027-03-14', '2027-03-13');
    assert.equal(pending.nextAmount, null);
    const outcomes = dailyOutcomes(history, '2027-03-14', '2027-03-15');
    assert.equal(outcomes.length, 1);
    assert.equal(outcomes[0].nextAmount, 80000);
});

test('a final quote without a call supersedes an earlier call on the same date', () => {
    const history = [quote('2027-05-01', 50000, target), quote('2027-05-01', 52000)];
    assert.equal(dailyOutcomes(history, '2027-05-10', '2027-05-03').length, 0);
});
