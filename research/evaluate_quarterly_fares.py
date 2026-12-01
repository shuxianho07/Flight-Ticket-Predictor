"""Test one-quarter-ahead airport-pair averages, not individual ticket prices."""
import gzip
import json
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'FlightApi/Data/airport-fares.json.gz'
OUTPUT = ROOT / 'FlightApi/wwwroot/quarterly-model-evaluation.json'

def index(period):
    year, quarter = period.split('-Q')
    return 4 * int(year) + int(quarter)

def rows(markets):
    for market in markets:
        history = {index(q['period']):q for q in market['observations']}
        for t, value in sorted(history.items()):
            if t-1 in history and t-2 in history:
                last, previous = (history[i]['averageFare'] for i in (t-1,t-2))
                # Availability is by published period, not a real-time release simulation.
                yield (value['period'], (last, previous, last-previous), value['averageFare'])

def metrics(truth, estimate):
    return {'maeUsd': round(float(mean_absolute_error(truth,estimate)),2),
            'rmseUsd': round(float(root_mean_squared_error(truth,estimate)),2)}

def main():
    with gzip.open(SOURCE,'rt',encoding='utf-8') as source:
        observations = list(rows(json.load(source)))
    quarters = sorted({p for p,_,_ in observations})
    if len(quarters)<3:
        raise ValueError('Need at least two training quarters and one holdout')
    train = [(x,y) for p,x,y in observations if p < quarters[-1]]
    test = [(x,y) for p,x,y in observations if p == quarters[-1]]
    x_train,y_train = map(np.asarray,zip(*train))
    x_test,y_test = map(np.asarray,zip(*test))
    # Fixed hyperparameters, no tuning on holdout; forecast a change from prior fare.
    model = RandomForestRegressor(n_estimators=100,max_depth=8,min_samples_leaf=24,
                                  random_state=42,n_jobs=1)
    model.fit(x_train,y_train-x_train[:,0])
    result = {
        'target': 'Next published U.S. airport-pair quarterly mean fare in USD',
        'trainingQuarters': quarters[:-1], 'holdoutQuarter': quarters[-1],
        'trainingMarketQuarters': len(train), 'holdoutMarketQuarters': len(test),
        'previousQuarterBaseline': metrics(y_test,x_test[:,0]),
        'randomForest': metrics(y_test,x_test[:,0]+model.predict(x_test))
    }
    OUTPUT.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))

if __name__=='__main__':
    main()
