(() => {
  const {config,integer,rank,seasonAt,standings}=window.boyberryRankRules;
  const {roster,createRace}=window.boyberryRivals;
  const {seedNumber}=window.boyberryRules;
  const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
  const validSeason=value=>Number.isSafeInteger(value)&&value>=0&&value<=100000;
  const validId=value=>typeof value==='string'&&/^[a-z0-9:-]{1,120}$/i.test(value);
  const validScore=entry=>isObject(entry)&&validId(entry.id)&&
    ['score','distance','clean','errors','seconds'].every(key=>Number.isSafeInteger(entry[key])&&entry[key]>=0);
  const sanitizeRecords=(values,valid,limit)=>Array.isArray(values)?values.filter(valid).slice(-limit):[];
  const validRival=r=>isObject(r)&&validId(r.id)&&typeof r.alias==='string'&&r.alias.length<=40&&
    typeof r.avatar==='string'&&r.avatar.length<=8&&/^#[a-f0-9]{6}$/i.test(r.color)&&
    Number.isInteger(r.style)&&r.style>=0&&r.style<4&&Number.isFinite(r.skill)&&r.skill>=0&&r.skill<=1&&
    Number.isFinite(r.regularity)&&r.regularity>=0&&r.regularity<=1;
  const validRoster=profiles=>Array.isArray(profiles)&&profiles.length===19&&profiles.every(validRival)&&
    new Set(profiles.map(profile=>profile.id)).size===19;
  const validMatch=r=>isObject(r)&&validId(r.id)&&validSeason(r.season)&&Number.isSafeInteger(r.number)&&r.number>0&&
    Number.isInteger(r.group)&&r.group>=0&&r.group<=21&&Number.isSafeInteger(r.seed)&&r.seed>=0&&r.seed<=0xffffffff&&
    [1,config.version].includes(r.version)&&validRoster(r.profiles)&&
    (r.version===config.version||Array.isArray(r.results)&&r.results.length===19&&
      r.results.every((entry,index)=>validScore(entry)&&entry.id===r.profiles[index].id));
  const validRound=r=>isObject(r)&&validId(r.id)&&validSeason(r.season)&&
    Number.isInteger(r.before)&&r.before>=0&&r.before<=config.maxPR&&
    Number.isInteger(r.after)&&r.after>=0&&r.after<=config.maxPR&&
    Array.isArray(r.entries)&&[0,20].includes(r.entries.length)&&validRoster(r.profiles)&&
    r.entries.every(entry=>validScore(entry)&&Number.isInteger(entry.place)&&entry.place>=1&&entry.place<=20);
  const validArchive=r=>isObject(r)&&validSeason(r.season)&&
    Number.isInteger(r.best)&&r.best>=0&&r.best<=config.maxPR&&Number.isInteger(r.final)&&r.final>=0&&r.final<=config.maxPR;
  const validReward=r=>isObject(r)&&validSeason(r.season)&&Number.isInteger(r.league)&&r.league>=0&&r.league<=6;
  function clean(raw,now=Date.now()) {
    const source=isObject(raw)?raw:{};
    const season=validSeason(source.season)?source.season:seasonAt(now);
    const pr=integer(source.pr,config.maxPR);
    const groups={};
    for(let i=0;i<22;i++)if(validRoster(source.groups?.[i]))groups[i]=source.groups[i];
    const pending=validMatch(source.pending)&&source.pending.season===season?source.pending:null;
    const history=sanitizeRecords(source.history,validRound,config.historyLimit);
    const personalBest=Math.max(integer(source.personalBest),integer(source.record),
      ...history.map(round=>round.entries.find(entry=>entry.id==='player')?.score??0));
    return {
      season,observed:Math.max(season,validSeason(source.observed)?source.observed:season),
      pr,best:Math.max(pr,integer(source.best,config.maxPR)),record:integer(source.record),personalBest,
      serial:Math.max(integer(source.serial),pending?.number??0),groups,pending,
      history,
      archive:sanitizeRecords(source.archive,validArchive,100000),
      prizes:sanitizeRecords(source.prizes,validReward,100000),
      settled:integer(source.settled)
    };
  }
  function advance(state,now=Date.now()) {
    state.observed=Math.max(state.observed,seasonAt(now));
    if(state.pending||state.season>=state.observed)return;
    const earned=rank(state.best);
    if(!state.archive.some(entry=>entry.season===state.season)){
      state.archive.push({season:state.season,best:state.best,final:state.pr});
      if(!state.prizes.some(prize=>prize.season===state.season))
        state.prizes.push({season:state.season,league:earned.index});
    }
    const skipped=state.observed-state.season;
    for(let i=0;i<skipped&&state.pr>2;i++)state.pr=Math.round(state.pr*config.resetFactor);
    if(state.pr<=2)state.pr=Math.round(state.pr*config.resetFactor);
    state.season=state.observed;
    state.best=state.pr;
    state.record=0;
    state.groups={};
  }
  function groupOf(state) {
    const group=rank(state.pr).key;
    return state.groups[group] ??= roster(state.season,group);
  }
  function start(state,now=Date.now()) {
    advance(state,now);
    if(state.pending)return null;
    const group=rank(state.pr).key;
    const number=++state.serial;
    const id=[state.season,group,number,config.version].join(':');
    const seed=seedNumber('ranked:'+id);
    const round={id,season:state.season,group,number,seed,version:config.version,profiles:groupOf(state)};
    state.pending=round;
    return state.pending;
  }
  function finish(state,id,player,{abandon=false,now=Date.now()}={}) {
    const round=state.pending;
    if(!round || round.id!==id || round.number<=state.settled)return null;
    const entries=abandon?[]:standings(createRace(round).sample(player.seconds),player);
    const mine=entries.find(entry=>entry.id==='player');
    const before=state.pr;
    state.pr=integer(before+(abandon?config.abandon:mine.pr),config.maxPR);
    state.best=Math.max(state.best,state.pr);
    if(mine){
      state.record=Math.max(state.record,mine.score);
      state.personalBest=Math.max(state.personalBest,mine.score);
    }
    const summary={id,season:round.season,seed:round.seed,before,after:state.pr,
      record:state.personalBest,status:abandon?'abandoned':'completed',entries,profiles:round.profiles};
    state.history.push(summary);
    state.history=state.history.slice(-config.historyLimit);
    state.settled=round.number;
    state.pending=null;
    advance(state,now);
    groupOf(state);
    return summary;
  }
  function mergeImport(incoming,current) {
    const imported=clean(incoming);
    const original=clean(current);
    // A copy may transfer to an empty device. When importing into an existing
    // profile, keep the current run ledger and unique season rewards.
    imported.settled=Math.max(imported.settled,original.settled);
    imported.serial=Math.max(imported.serial,original.serial,imported.settled);
    if(imported.pending&&imported.pending.number<=imported.settled)imported.pending=null;
    imported.observed=Math.max(imported.observed,original.observed);
    imported.prizes=[...new Map([...imported.prizes,...original.prizes].map(r=>[r.season,r])).values()];
    imported.archive=[...new Map([...imported.archive,...original.archive].map(r=>[r.season,r])).values()];
    advance(imported);
    groupOf(imported);
    return imported;
  }
  window.boyberryRanked={clean,advance,groupOf,start,finish,mergeImport,validRoster,validMatch,validRound};
})();
