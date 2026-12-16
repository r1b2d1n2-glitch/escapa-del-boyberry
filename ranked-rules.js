(() => {
  const config=Object.freeze({
    version:2, seasonDays:28, epoch:Date.UTC(2026,0,1),
    resetFactor:.75, maxPR:3000, abandon:-38, maxBonus:240, perClean:4, historyLimit:40
  });
  const leagues=[
    {name:'Bronce',start:0,color:'#eea978',mark:'⬟',title:'Primer turno'},
    {name:'Plata',start:400,color:'#d2e3ed',mark:'◆',title:'Reflejos de plata'},
    {name:'Oro',start:800,color:'#ffd36d',mark:'✦',title:'Turno dorado'},
    {name:'Platino',start:1200,color:'#7ef1cf',mark:'⬢',title:'Pulso de platino'},
    {name:'Diamante',start:1600,color:'#88c7ff',mark:'◈',title:'Pista de diamante'},
    {name:'Maestro',start:2000,color:'#daacff',mark:'✹',title:'Maestría nocturna'},
    {name:'Élite',start:2500,color:'#ff8e9f',mark:'♛',title:'Élite del club'}
  ];
  const divisions=['IV','III','II','I'];
  const dateSpan=config.seasonDays*86400000;
  const seasonAt=now=>Math.max(0,Math.floor((now-config.epoch)/dateSpan));
  const seasonEnd=season=>config.epoch+(season+1)*dateSpan;
  const integer=(value,max=Number.MAX_SAFE_INTEGER)=>
    Number.isFinite(value)?Math.min(max,Math.max(0,Math.floor(value))):0;
  function rank(points) {
    points=integer(points,config.maxPR);
    const index=leagues.findLastIndex(league=>points>=league.start);
    const league=leagues[index];
    const division=index<5?Math.floor((points-league.start)/100):0;
    const floor=league.start+division*100;
    const next=index<5?floor+100:leagues[index+1]?.start??config.maxPR;
    return { ...league,index,key:index<5?index*4+division:15+index,
      label:index<5?league.name+' '+divisions[division]:league.name,
      floor,next,progress:Math.min(1,(points-floor)/(next-floor)) };
  }
  function performance({distance,clean,errors,seconds}) {
    const meters=integer(distance,Math.floor(Number.MAX_SAFE_INTEGER/2));
    const safeClears=integer(clean,Math.ceil(meters/8));
    return {distance:meters,clean:safeClears,errors:integer(errors),seconds:integer(seconds),
      score:meters+Math.min(Math.max(config.maxBonus,Math.floor(meters*.16)),safeClears*config.perClean)};
  }
  const compare=(a,b)=>b.score-a.score||b.distance-a.distance||a.errors-b.errors;
  const deltaAt=place=>Math.round(42-4*place);
  const zone=place=>place<=4?'promotion':place>=15?'danger':place>=11?'risk':'neutral';
  function standings(rivals,player) {
    const entries=[...rivals,{id:'player',...performance(player)}].sort(compare);
    for(let i=0;i<entries.length;){
      let end=i+1;
      while(end<entries.length&&compare(entries[i],entries[end])===0)end++;
      for(let j=i;j<end;j++)entries[j]={...entries[j],place:i+1,pr:deltaAt((i+1+end)/2)};
      i=end;
    }
    return entries;
  }
  window.boyberryRankRules={config,leagues,rank,integer,seasonAt,seasonEnd,performance,standings,deltaAt,zone};
})();
