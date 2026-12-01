(() => {
    const section = document.getElementById('methods');
    const result = document.getElementById('model-evaluation');
    const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    let started = false;
    async function load() {
        if (started || !section.open) return;
        started = true;
        try {
            const response = await fetch('/quarterly-model-evaluation.json');
            if (!response.ok) throw new Error('Validation results unavailable');
            const d = await response.json();
            const rf = d.randomForest, base = d.previousQuarterBaseline;
            result.textContent = `${d.holdoutQuarter} holdout: ${d.holdoutMarketQuarters.toLocaleString()} airport pairs. Random Forest: ${money.format(rf.maeUsd)} MAE, ${money.format(rf.rmseUsd)} RMSE. Previous-quarter baseline: ${money.format(base.maeUsd)} MAE, ${money.format(base.rmseUsd)} RMSE. The regression is a research result, not a booking recommendation.`;
        } catch {
            result.textContent = 'Validation results could not be loaded. See the repository to reproduce them.';
        }
    }
    section.addEventListener('toggle', load);
    load();
})();
