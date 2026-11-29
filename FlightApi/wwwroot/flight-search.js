(() => {
    'use strict';
    const by=id=>document.getElementById(id), form=by('window-form');
    const {estimate,iso,date}=window.flightBookingWindow;
    const field=(f,name)=>f.elements.namedItem(name);
    const f=name=>field(form,name);
    const today=()=>{
        const now=new Date();
        return new Date(now.getTime()-now.getTimezoneOffset()*60_000).toISOString().slice(0,10);
    };
    const format=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d));
    const range=w=>w.start===w.end?format(w.start):format(w.start)+' – '+format(w.end);
    const rel=x=>Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:0}).format(Math.abs(x))+(x<0?' lower':x>0?' higher':' change');
    let last=null;
    const airports=[...by('window-airports').options].map(o=>({code:o.value,name:o.label}));
    const aliases={toronto:'YYZ',montreal:'YUL',shanghai:'PVG',beijing:'PEK',nyc:'JFK','new york':'JFK',tokyo:'HND'};
    function airport(value) {
        const raw=value.trim(), key=raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
        const found=airports.find(a=>a.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')===key);
        return aliases[key] || found?.code || (/^[a-z]{3}$/i.test(raw)?raw.toUpperCase():'');
    }
    const city=code=>airports.find(a=>a.code===code)?.name;
    function updateAirports() {
        ['origin','destination'].forEach(k=>{
            f(k).setCustomValidity('');
            const code=airport(f(k).value);
            by('window-'+k+'-city').textContent=city(code)||'City or airport code';
        });
    }

    function sync(){
        const round=f('kind').value==='round-trip';
        by('window-return').hidden=!round;
        f('returnDate').disabled=!round;
        f('returnDate').required=round;
        f('returnDate').min=f('departure').value||today();
    }
    function getPlan(){
        return {
            today:today(), origin:airport(f('origin').value),
            destination:airport(f('destination').value),
            departure:f('departure').value, kind:f('kind').value,
            returnDate:f('kind').value==='round-trip'?f('returnDate').value:null,
            cabin:f('cabin').value,currency:f('currency').value
        };
    }
    function saved(){
        try{
            const data=JSON.parse(localStorage.getItem('flightjournal.trips.v1'));
            return data?.version===1&&Array.isArray(data.trips)?data.trips:[];
        }catch{return [];}
    }
    function display(plan,trips,isSample=false){
        const result=estimate(plan,trips);
        last=isSample?null:plan;
        by('window-scope').textContent=(isSample?'ILLUSTRATIVE SAMPLE · ':'')+plan.origin+' → '+plan.destination+' · '+format(plan.departure)+' · '+plan.cabin+' · '+plan.currency;
        let title,description;
        if(result.status==='supported'){
            title='Best supported window: '+range(result.winner);
            description='In '+result.winner.sample+' matched past trips, fares in this window were a median '+rel(result.winner.change)+' than at the same booking lead time as today. '+result.winner.lower+' of '+result.winner.sample+' were cheaper. '+(isSample?'These are sample prices, not real fares.':'This is a historical pattern, not a guarantee.');
        }else if(result.status==='no-lower'){
            title='No clearly cheaper later window found';
            description='The available comparisons did not show a consistently lower later window. This does not rule out a future price drop.';
        }else if(result.status==='close'){
            title='Departure is within six days';
            description='There is no later comparison window in this tool. Check actual fares for your dates.';
        }else if(result.status==='range'){
            title='Choose a departure within the next 365 days';
            description='The booking-window comparison only covers the year before departure.';
        }else{
            title='No buy window for this trip yet';
            description='There aren’t enough comparable fares saved here. Track this trip to start recording prices.';
        }
        by('window-results').dataset.status=result.status;
        by('window-explain').hidden=result.status!=='insufficient';
        by('window-explain').open=false;
        by('window-title').textContent=title;
        by('window-description').textContent=description;
        const cards=result.windows?.map(win=>{
            const a=document.createElement('div');a.className='flight-window'+(win===result.winner?' selected':'');
            const b=document.createElement('strong');b.textContent=win.lead[0]+'–'+win.lead[1]+' days before departure';
            const c=document.createElement('span');c.textContent=range(win);
            const d=document.createElement('small');d.textContent=rel(win.change)+' · '+win.sample+' paired trips';
            a.append(b,c,d);return a;
        })??[];
        by('window-timing').replaceChildren(...cards);
        by('window-save').hidden=isSample;
        by('window-sample').hidden=isSample;
        by('window-results').hidden=false;
        by('window-title').focus();
    }
    function sample(){
        const current=date(today()), depart=current+75;
        const plan={today:iso(current),departure:iso(depart),origin:'YYZ',destination:'YVR',kind:'one-way',returnDate:null,cabin:'Economy',currency:'CAD'};
        const rows=[[520,490,455,410,460,540],[550,525,480,445,500,560],[510,505,458,402,469,590],[570,530,490,436,485,590]];
        const trips=rows.map((prices,i)=>{
            const dep=depart-365*(i+1), leads=[75,51,37,24,12,4];
            return {...plan,departure:iso(dep),quotes:prices.map((n,j)=>({date:iso(dep-leads[j]),amount:n*100}))};
        });
        display(plan,trips,true);
    }
    f('departure').min=today();
    form.addEventListener('change',sync);
    sync();
    by('window-swap').addEventListener('click',()=>{[f('origin').value,f('destination').value]=[f('destination').value,f('origin').value];updateAirports();});
    ['origin','destination'].forEach(k=>f(k).addEventListener('input',updateAirports));
    updateAirports();
    form.addEventListener('submit',e=>{
        e.preventDefault();
        sync();
        const plan=getPlan();
        f('origin').setCustomValidity(plan.origin?'':'Enter a three-letter airport code or a city from the suggestions.');
        f('destination').setCustomValidity(!plan.destination?'Enter a three-letter airport code or a city from the suggestions.':plan.origin===plan.destination?'Choose two different airports.':'');
        if(!form.reportValidity())return;
        display(plan,saved());
    });
    by('window-try').addEventListener('click',sample);
    by('window-sample').addEventListener('click',sample);
    by('window-save').addEventListener('click',()=>{
        if(!last)return;
        const tracker=by('trip-form');
        for(const k of ['kind','origin','destination','departure','cabin','currency']){
            const input=field(tracker,k);input.value=last[k];input.dispatchEvent(new Event('change',{bubbles:true}));
        }
        field(tracker,'returnDate').value=last.returnDate??'';
        by('trip-editor').open=true;
        by('journal').scrollIntoView({block:'start'});
        field(tracker,'origin').focus({preventScroll:true});
    });
    document.querySelector('a[href="#benchmarks"]').addEventListener('click',()=>{by('benchmarks').open=true;});
    if(location.hash==='#benchmarks'||location.hash==='#fareForm')by('benchmarks').open=true;
    if(location.hash==='#personal')by('personal').open=true;
})();
