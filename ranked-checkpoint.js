(() => {
  const commands=['left','right','jump','slide'];
  function create(scope){
    const key='boyberry.'+scope+'.ranked.checkpoint';
    function read(round){
      try{
        const data=JSON.parse(localStorage.getItem(key));
        if(!data||data.id!==round.id||data.seed!==round.seed||data.version!==round.version||
          !Number.isInteger(data.tick)||data.tick<0||data.tick>21600||!Array.isArray(data.inputs)||
          data.inputs.length>30000)return null;
        let prior=0;
        for(const entry of data.inputs){
          if(!Array.isArray(entry)||!Number.isInteger(entry[0])||entry[0]<prior||entry[0]>data.tick||
            !commands.includes(entry[1]))return null;
          prior=entry[0];
        }
        return data;
      }catch{return null;}
    }
    function write(round,tick,inputs){
      try{localStorage.setItem(key,JSON.stringify({id:round.id,seed:round.seed,version:round.version,tick,inputs}));}
      catch { /* The pending round and its results are still stored transactionally. */ }
    }
    function clear(id){
      try{
        const data=JSON.parse(localStorage.getItem(key));
        if(data?.id===id)localStorage.removeItem(key);
      }catch{ /* Stale copies are ignored by read. */ }
    }
    return {read,write,clear};
  }
  window.boyberryCheckpoint={create};
})();
