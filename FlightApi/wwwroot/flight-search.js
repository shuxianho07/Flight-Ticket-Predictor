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
    const rangeFormat=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
    const range=w=>rangeFormat.formatRange(new Date(w.start),new Date(w.end));
    const rel=x=>Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:0}).format(Math.abs(x))+(x<0?' lower':x>0?' higher':' change');
    let last=null;
    const airports=[...by('window-airports').options].map(o=>({code:o.value,name:o.label}));
    const aliases={toronto:'YYZ',montreal:'YUL',shanghai:'PVG',beijing:'PEK',nyc:'JFK','new york':'JFK',tokyo:'HND'};
    function airport(value) {
        const raw=value.trim(), key=raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
        const found=airports.find(a=>a.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')===key);
        return (Object.hasOwn(aliases,key)?aliases[key]:null) || found?.code || (/^[a-z]{3}$/i.test(raw)?raw.toUpperCase():'');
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
        const publicData = !isSample && result.status === 'insufficient' ? window.flightPublicBooking.reference(plan) : null;
        let title,description,dates='';
        if(result.status==='supported'){
            title='Best time to watch prices';
            dates=range(result.winner);
            description='In '+result.winner.sample+' similar past trips, fares were typically '+rel(result.winner.change)+' in this window. '+(isSample?'Sample prices only.':'That’s a historical pattern, not a guarantee.');
        }else if(result.status==='no-lower'){
            title='No clear reason to wait';
            description='Your past fares didn’t show a consistently cheaper window before departure.';
        }else if(result.status==='close'){
            title='Check prices now';
            description='Departure is less than a week away. There’s no later window to compare.';
        }else if(result.status==='range'){
            title='Choose a date within the next year';
            description='The tool compares booking windows up to 365 days before departure.';
        }else if(publicData?.type==='market-window' && publicData.remaining){
            title='Typical booking window';
            dates=range(publicData.remaining);
            description='This comes from a broad public benchmark, not a prediction for your flight.';
        }else if(publicData?.type==='market-window'){
            title='The typical booking window has passed';
            description='Check current fares. The public benchmark does not show whether waiting will help.';
        }else if(publicData?.type==='fare-context'){
            title='Check prices now';
            description='There’s a public price benchmark for this route, but no reliable timing estimate for your ticket.';
        }else{
            title='No reliable buy date yet';
            description='There isn’t enough fare history for this trip. Check current prices or track the trip to start recording them.';
        }
        by('window-results').dataset.status=result.status;
        by('window-explain').hidden=result.status!=='insufficient'||Boolean(publicData);
        by('window-explain').open=false;
        by('window-title').textContent=title;
        by('window-dates').textContent=dates;
        by('window-dates').hidden=!dates;
        by('window-description').textContent=description;
        by('window-reference').hidden=!publicData;
        if(publicData){
            by('window-reference-scope').textContent='Public reference · '+publicData.scope;
            by('window-reference-value').textContent=publicData.value || publicData.low+'–'+publicData.high+' days before departure';
            by('window-reference-note').textContent=publicData.explanation;
            const source=by('window-reference-source');source.href=publicData.url;source.textContent=publicData.name;
        }
        by('window-shop').href=window.flightPublicBooking.shoppingLink(plan);
        const cards=result.windows?.map(win=>{
            const a=document.createElement('div');a.className='flight-window'+(win===result.winner?' selected':'');
            const b=document.createElement('strong');b.textContent=win.lead[0]+'–'+win.lead[1]+' days before departure';
            const c=document.createElement('span');c.textContent=range(win);
            const d=document.createElement('small');d.textContent=rel(win.change)+' · '+win.sample+' paired trips';
            a.append(b,c,d);return a;
        })??[];
        by('window-timing').replaceChildren(...cards);
        by('window-other').hidden=!cards.length;
        by('window-other').open=false;
        by('window-shop').hidden=isSample||result.status==='range';
        by('window-save').hidden=isSample||result.status==='range';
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
