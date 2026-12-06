(() => {
    'use strict';
    // Published research summaries, not a live feed or a model trained on individual quotes.
    const markets = {
        CA: new Set('YYZ YVR YUL YYC YEG YOW YHZ YWG YQB YXE YQR YYT YLW YHM YKF YXU YYJ YCD YTZ YXX YYG YQM YFC YSJ YQT YXS YQU YMM YDF YQQ YSB YAM CYQX YQX YZF YXY'.split(' ')),
        US: new Set('JFK EWR LGA LAX SFO OAK SJC SEA PDX BOS ORD MDW ATL MIA FLL TPA MCO DFW DAL IAH HOU AUS SAN SLC DEN LAS PHX RDU CLT MSP DTW IAD DCA BWI PHL PIT CVG IND MKE BNA STL MSY HNL ANC SJU CLE ABQ RNO SMF SNA ONT BUR PBI PHL BUF ROC SYR BDL SAT MCI OMA RSW JAX CHS GSP RIC ORF'.split(' '))
    };
    const intl = new Set('PVG SHA PEK PKX HKG NRT HND KIX ICN TPE SIN BKK KUL DEL BOM MNL DXB DOH IST CDG LHR LGW AMS FRA MUC FCO MAD BCN LIS DUB ZRH GVA VIE CPH ARN OSL HEL CUN MEX GDL PVR SJD NLU GRU EZE LIM BOG SCL EDI MAN SYD MEL AKL JNB CPT TLV CAI NBO'.split(' '));
    const reports = {
        CA:{name:'Expedia Canada 2026 Air Hacks',url:'https://www.expedia.ca/newsroom/expedia-2026-air-hacks-3/',domestic:[31,45],international:[15,30],market:'Canadian'},
        US:{name:'Expedia U.S. 2026 Air Hacks',url:'https://www.expedia.com/newsroom/expedia-2026-air-hacks/',domestic:[15,30],international:[8,15],market:'U.S.'}
    };
    function reference(plan) {
        if(plan.origin==='YYZ'&&plan.destination==='PVG'&&plan.cabin==='Business'&&plan.kind==='one-way'&&plan.currency==='CAD'){
            return {
                type:'fare-context', value:'C$4,585–C$5,275', scope:'Nonstop, one-way business class',
                explanation:'Expedia publishes a typical price range for this route, not a fare for your date. It doesn’t say which future day will be cheapest.',
                name:'Expedia Canada route guide',url:'https://www.expedia.ca/lp/flights/yyz/pvg/toronto-to-shanghai?flightType=oneway'
            };
        }
        if(plan.cabin!=='Economy')return null;
        // The source describes Expedia country-site averages. Use known origin
        // and destination markets; never treat an unknown code as international.
        const country=Object.keys(markets).find(key=>markets[key].has(plan.origin));
        const destinationCountry=Object.keys(markets).find(key=>markets[key].has(plan.destination));
        if(!country||!destinationCountry&&!intl.has(plan.destination))return null;
        const band=country===destinationCountry?'domestic':'international';
        const report=reports[country], [low,high]=report[band];
        const {date,iso}=window.flightBookingWindow;
        const today=date(plan.today),dep=date(plan.departure);
        if(!Number.isFinite(today)||!Number.isFinite(dep)||dep<today)return null;
        const start=dep-high,end=dep-low;
        return {type:'market-window', low,high,start:iso(start),end:iso(end),
            remaining:today>end?null:{start:iso(Math.max(today,start)),end:iso(end)},
            scope:report.market+' '+band+' economy bookings',
            explanation:'This is a broad market average from Expedia bookings, Dec 2024–Nov 2025. It isn’t specific to your route, travel date or ticket type.',
            name:report.name,url:report.url};
    }
    function shoppingLink(plan) {
        if(!plan.origin||!plan.destination)return 'https://www.google.com/travel/flights';
        const words=[plan.kind==='round-trip'?'round trip':'one way',plan.cabin,'flights',plan.origin,'to',plan.destination,'departing',plan.departure];
        if(plan.returnDate)words.push('returning',plan.returnDate);
        if(plan.currency)words.push('prices in',plan.currency);
        const url=new URL('https://www.google.com/search');
        url.searchParams.set('q',words.join(' '));
        return url.href;
    }
    window.flightPublicBooking=Object.freeze({reference,shoppingLink});
})();
