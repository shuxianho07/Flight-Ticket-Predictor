(() => {
    'use strict';
    const day=86400000, bins=[[0,6],[7,13],[14,20],[21,29],[30,44],[45,59],[60,89],[90,119],[120,179],[180,365]];
    const date = s => {
        if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;
        const t=Date.parse(s);
        return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t/day:NaN;
    };
    const iso=n=>new Date(n*day).toISOString().slice(0,10);
    const median=a=>{const s=[...a].sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
    const season=n=>date('2000-'+iso(n).slice(5));
    function estimate(plan, trips) {
        const departure=date(plan.departure), today=date(plan.today), days=departure-today;
        const current=bins.findIndex(([l,h])=>l<=days&&days<=h);
        if(current<0)return {status:'range'};
        if(current===0)return {status:'close'};
        const matching=[];
        const departures=new Set();
        for(const t of Array.isArray(trips)?trips:[]){
            if(!t||['origin','destination','kind','cabin','currency'].some(k=>t[k]!==plan[k]))continue;
            const depart=date(t.departure);
            if(!Number.isFinite(depart) || depart>=today || departures.has(t.departure))continue;
            const gap=Math.abs(season(depart)-season(departure));
            if(Math.min(gap,366-gap)>60)continue;
            if(plan.kind==='round-trip' && !(Math.abs((date(t.returnDate)-depart)-(date(plan.returnDate)-departure))<=2))continue;
            const observed=new Map();
            for(const quote of Array.isArray(t.quotes)?t.quotes:[]){
                if(!quote || !Number.isFinite(quote.amount)||quote.amount<=0)continue;
                const lead=depart-date(quote.date);
                const b=bins.findIndex(([l,h])=>l<=lead&&lead<=h);
                if(b>=0){
                    if(!observed.has(b))observed.set(b,new Map());
                    observed.get(b).set(quote.date,quote.amount);
                }
            }
            if(!observed.has(current))continue;
            departures.add(t.departure);
            const typical=new Map([...observed].map(([b,byDate])=>[b,median([...byDate.values()])]));
            matching.push(typical);
        }
        const windows=[];
        bins.slice(0,current).forEach(([l,h],b)=>{
            const paired=matching.filter(observed=>observed.has(b)).map(observed=>observed.get(b)/observed.get(current)-1);
            if(paired.length>=3)windows.push({start:iso(departure-h),end:iso(departure-l),lead:[l,h],change:median(paired),
                sample:paired.length,lower:paired.filter(x=>x<0).length});
        });
        const winner=windows.filter(b=>b.change<=-.05&&b.lower/b.sample>=2/3).sort((a,b)=>a.change-b.change||b.sample-a.sample||b.lead[0]-a.lead[0])[0];
        return {status:winner?'supported':windows.length?'no-lower':'insufficient',winner,windows};
    }
    window.flightBookingWindow=Object.freeze({estimate,iso,date});
})();
