(() => {
    'use strict';
    function evaluate(current, previous, target = null) {
        if (!Number.isFinite(current) || current <= 0) return null;
        if (Number.isFinite(target) && target > 0)
            return { decision: current <= target ? 'BUY' : 'WAIT', reference: target, basis: 'target' };
        if (!Array.isArray(previous) || previous.length < 3 ||
            previous.some(n => !Number.isFinite(n) || n <= 0)) return null;
        const sorted = [...previous].sort((a,b) => a-b);
        const mid = Math.floor(sorted.length / 2);
        const reference = sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
        return { decision: current <= reference ? 'BUY' : 'WAIT', reference, basis: 'median', count: sorted.length };
    }
    function forQuote(quote, quotes, target) {
        const earlier = new Map();
        for (const item of quotes) {
            if (item.date < quote.date) earlier.set(item.date, item.amount);
        }
        return evaluate(quote.amount, [...earlier.values()], target);
    }

    function dailyOutcomes(quotes, departure, today) {
        const days = new Map();
        for (const quote of quotes) {
            if (quote.loggedOn !== quote.date || quote.date > today || quote.date > departure) continue;
            const day = days.get(quote.date);
            if (day) day.last = quote;
            else days.set(quote.date, { first: quote, last: quote });
        }
        const outcomes = [];
        for (const { last } of days.values()) {
            if (!last.call || last.date >= departure) continue;
            const nextDay = new Date(last.date + 'T00:00:00Z');
            nextDay.setUTCDate(nextDay.getUTCDate() + 1);
            const due = nextDay.toISOString().slice(0, 10);
            const followUp = days.get(due)?.first;
            const decision = last.amount <= last.call.reference ? 'BUY' : 'WAIT';
            outcomes.push({
                date: last.date, decision, basis: last.call.basis, reference: last.call.reference,
                amount: last.amount, due, nextAmount: followUp?.amount ?? null,
                status: followUp ? 'paired' : due < today ? 'missed' : 'pending'
            });
        }
        return outcomes.sort((a, b) => b.date.localeCompare(a.date));
    }
    window.flightFareGuidance = Object.freeze({ evaluate, forQuote, dailyOutcomes });
})();
