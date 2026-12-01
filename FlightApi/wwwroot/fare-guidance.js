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
    window.flightFareGuidance = Object.freeze({ evaluate });
})();
