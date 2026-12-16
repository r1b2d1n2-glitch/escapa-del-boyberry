(() => {
  const commands=['left','right','jump','slide','pause'];
  function create(scope){
    const key='boyberry.'+scope+'.ranked.checkpoint';
    const segmentKey=index=>key+'.'+index;
    const metadata=()=>JSON.parse(localStorage.getItem(key));
    const matches=(data,round)=>data?.id===round.id&&data.seed===round.seed&&data.version===round.version;
    function header(round){
      try{
        const data=metadata();
        return matches(data,round)&&Number.isSafeInteger(data.tick)&&data.tick>=0?data:null;
      }catch{return null;}
    }
    function read(round){
      try{
        const data=header(round);
        if(!data)return null;
        if(data.final){
          const {stats,reason,runId}=data.final;
          if(typeof runId!=='string'||!runId||runId.length>180||typeof reason!=='string'||reason.length>200||
            !stats||!['distance','clean','errors','elapsed','tests','score'].every(key=>Number.isFinite(stats[key])&&stats[key]>=0))
            return null;
          return {final:data.final};
        }
        const inputs=[];
        let prior=0;
        function append(entries){
          if(!Array.isArray(entries))throw new Error('Punto de control incompleto');
          for(const [tick,command] of entries){
            if(!Number.isSafeInteger(tick)||tick<prior||tick>data.tick||!commands.includes(command))
              throw new Error('Entrada dañada');
            inputs.push([tick,command]);
            prior=tick;
          }
        }
        // The original checkpoint is kept as a prefix until the round settles.
        if(data.inputs)append(data.inputs);
        for(let i=0;i<(data.segments??0);i++)append(JSON.parse(localStorage.getItem(segmentKey(i))));
        return {tick:data.tick,inputs};
      }catch{return null;}
    }
    function write(round,tick,inputs){
      try{
        const old=metadata();
        if(old&&!matches(old,round))clear(old.id);
        const current=header(round);
        const segments=current?.segments??0;
        if(inputs.length)localStorage.setItem(segmentKey(segments),JSON.stringify(inputs));
        localStorage.setItem(key,JSON.stringify({id:round.id,seed:round.seed,version:round.version,tick,
          segments:segments+Number(inputs.length>0),inputs:current?.inputs}));
        return true;
      }catch{return false;}
    }
    function writeFinal(round,tick,final){
      try{
        const current=header(round);
        localStorage.setItem(key,JSON.stringify({...current,id:round.id,seed:round.seed,version:round.version,tick,final}));
      }catch{ /* If the write fails, the last recoverable segment still exists. */ }
    }
    function clear(id){
      try{
        const data=metadata();
        if(data?.id!==id)return;
        // An interrupted write can leave one uncommitted segment.
        for(let i=0;i<=(data.segments??0);i++)localStorage.removeItem(segmentKey(i));
        localStorage.removeItem(key);
      }catch{ /* Stale copies are ignored by read. */ }
    }
    return {header,read,write,writeFinal,clear};
  }
  window.boyberryCheckpoint={create};
})();
