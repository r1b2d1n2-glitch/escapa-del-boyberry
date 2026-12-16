(() => {
  const {config,leagues,rank,seasonEnd,zone}=window.boyberryRankRules;
  const {styles}=window.boyberryRivals;
  const formatter=new Intl.NumberFormat('es-ES');
  const date=new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short'});
  const number=value=>formatter.format(value);
  const signed=value=>value>0?'+'+value:String(value);
  function node(tag,text,className){
    const value=document.createElement(tag);
    if(text!==undefined)value.textContent=text;
    if(className)value.className=className;
    return value;
  }
  function badge(r){
    const item=node('span',r.mark,'league-mark');
    item.style.setProperty('--league-color',r.color);
    item.setAttribute('aria-hidden','true');
    return item;
  }
  const zoneText={promotion:'↑ ZONA DE ASCENSO',danger:'↓ ZONA DE DESCENSO',
    risk:'! Riesgo de perder PR',neutral:'• Zona neutral'};
  const mark={promotion:'↑',danger:'↓',risk:'!',neutral:'•'};
  function decorate(row,entry){
    const area=zone(entry.place);
    row.dataset.zone=area;
    row.dataset.place=entry.place;
    const icon=node('span',mark[area],'rank-zone-icon');
    icon.title=zoneText[area];
    icon.setAttribute('aria-label',zoneText[area]);
    return icon;
  }
  function makeLiveRankUI(panel){
    const get=id=>document.getElementById(id);
    const list=get('live-rank-neighbors'), place=get('live-rank-place'), notice=get('live-rank-notice');
    const slots=[0,1,2].map(()=>{
      const row=node('li',undefined,'live-rank-row');
      const position=node('span'), name=node('strong'), points=node('span');
      row.append(position,name,points);
      list.append(row);
      return {row,position,name,points};
    });
    let profiles=new Map(), lastZone=null, message='', messageUntil=0;
    function reset(roster){
      profiles=new Map(roster.map(profile=>[profile.id,profile.alias]));
      lastZone=null;message='';messageUntil=0;
      panel.dataset.zone='neutral';
      notice.textContent='';
    }
    function render(entries,pr,time){
      const index=entries.findIndex(entry=>entry.id==='player');
      const player=entries[index],area=zone(player.place);
      const above=entries[index-1], below=entries[index+1];
      if(lastZone!==area){
        const crossing=area==='danger'?'¡ESTÁS EN ZONA DE DESCENSO!':
          lastZone==='danger'?(area==='promotion'?'¡FUERA DE PELIGRO! ¡ZONA DE ASCENSO!':'¡FUERA DE PELIGRO!'):
            area==='promotion'&&time>0?'¡ZONA DE ASCENSO!':'';
        if(crossing){message=crossing;messageUntil=time+3.5;}
        lastZone=area;
      }
      const announcement=time<messageUntil?message:'';
      if(notice.textContent!==announcement)notice.textContent=announcement;
      panel.dataset.zone=area;
      panel.dataset.place=player.place;
      place.textContent=player.place+' / '+entries.length;
      get('live-rank-league').textContent=rank(pr).label;
      const estimated=Math.max(0,Math.min(config.maxPR,pr+player.pr))-pr;
      get('live-rank-zone').textContent=zoneText[area]+' · '+signed(estimated)+' PR est.';
      get('live-rank-score').textContent=number(player.score)+' pts · '+number(player.distance)+' m';
      for(const [i,entry] of [above,player,below].entries()){
        const {row,position,name,points}=slots[i];
        row.hidden=!entry;
        if(!entry)continue;
        const rowZone=zone(entry.place);
        row.dataset.zone=rowZone;
        row.dataset.place=entry.place;
        row.className='live-rank-row'+(entry.id==='player'?' your-result':'');
        position.textContent=mark[rowZone]+' '+entry.place+'º';
        name.textContent=entry.id==='player'?'Tú':profiles.get(entry.id);
        points.textContent=number(entry.score);
      }
      const gap=above?number(above.score-player.score)+' pts al rival de arriba':
        below?number(player.score-below.score)+' pts de ventaja':'';
      const risk=area==='danger'?' · Recupera '+(player.place-14)+' '+(player.place===15?'puesto':'puestos'):
        player.place>=13?' · Zona roja a '+(15-player.place)+' '+(player.place===14?'puesto':'puestos'):'';
      get('live-rank-gap').textContent=gap+risk;
    }
    return {reset,render,show(visible){panel.hidden=!visible;}};
  }
  function table(entries,profiles,showResults){
    const grid=node('table',undefined,'rank-table');
    const head=node('thead');
    const header=node('tr');
    for(const text of showResults?['Puesto','Participante','Puntos','Distancia','Errores']:['Participante','Estilo']){
      const label=node('th',text);label.scope='col';header.append(label);
    }
    head.append(header);grid.append(head);
    const body=node('tbody');
    const byId=new Map(profiles.map(profile=>[profile.id,profile]));
    for(const entry of entries){
      const player=entry.id==='player';
      const profile=byId.get(entry.id);
      if(!player&&!profile)continue;
      const row=node('tr',undefined,player?'your-result':undefined);
      if(showResults){
        const position=node('td');
        position.append(decorate(row,entry),node('span',entry.place+'º'));
        row.append(position);
      }
      const label=node('th');label.scope='row';
      const avatar=node('span',player?'★':profile.avatar,'rival-avatar');
      avatar.style.setProperty('--league-color',player?'#8cff82':profile.color);
      avatar.setAttribute('aria-hidden','true');
      label.append(avatar,node('span',player?'Tú':profile.alias));
      row.append(label);
      if(showResults)row.append(node('td',number(entry.score)),node('td',number(entry.distance)+' m'),node('td',number(entry.errors)));
      else row.append(node('td',player?'—':styles[profile.style].name));
      body.append(row);
    }
    grid.append(body);
    const wrap=node('div',undefined,'rank-table-wrap');wrap.append(grid);
    return wrap;
  }
  function makeRankedUI(progress,{practice,resume,abandon,changed}){
    const get=id=>document.getElementById(id);
    const dialog=get('rank-dialog'), contents=get('rank-contents'), status=get('rank-status');
    const tabs=['league','leagues','history','prizes'];
    let current='league', result=null;
    const say=message=>{status.textContent=message;};
    function renderResults(result,target){
      target.textContent='';
      const player=result.entries.find(entry=>entry.id==='player');
      const previous=rank(result.before), next=rank(result.after);
      const movement=Math.sign(next.key-previous.key);
      const total=result.after;
      target.dataset.movement=movement>0?'up':movement<0?'down':'same';
      const heading=movement>0?'Ascenso a '+next.label:
        movement<0?'Descenso a '+next.label:'Resultados de la carrera';
      target.append(node('h3',heading,'rank-result-title'));
      if(movement){
        const particles=node('span',undefined,'rank-result-particles');
        particles.setAttribute('aria-hidden','true');
        for(let i=0;i<8;i++){
          const dot=node('i');
          dot.style.setProperty('--particle',i);
          particles.append(dot);
        }
        target.append(particles);
      }
      const change=signed(total-result.before)+' PR · '+number(total)+' PR';
      target.append(node('p',player?player.place+'º de '+result.entries.length+' · '+number(player.score)+
        ' pts · '+number(player.distance)+' m · '+change:'Abandono · '+change));
      target.append(node('p',previous.label+' → '+next.label+' · Récord '+number(result.record??
        progress.state.ranked.personalBest)+' pts'));
      const bar=node('progress');
      bar.max=100;bar.value=next.progress*100;
      bar.setAttribute('aria-label','Progreso hacia la siguiente división');
      target.append(bar,node('p',total===config.maxPR?'PR máximos':
        number(next.next-total)+' PR para '+rank(next.next).label));
      if(player)target.append(table(result.entries,result.profiles,true));
    }
    function draw(tab){
      current=tab;
      const state=progress.state.ranked, currentRank=rank(state.pr), profiles=state.groups[currentRank.key]||[];
      for(const name of tabs)get('rank-nav-'+name).setAttribute('aria-pressed',String(name===tab));
      get('rank-practice').disabled=false;
      get('rank-recover').hidden=!state.pending;
      get('rank-resume').disabled=!state.pending||!resume(state.pending,true);
      contents.textContent='';
      if(tab==='result')renderResults(result,contents);
      if(tab==='league'){
        const heading=node('div',undefined,'rank-overview');
        const detail=node('div');
        detail.append(node('h3',currentRank.label),node('p',number(state.pr)+' PR · Mejor liga '+rank(state.best).label));
        const bar=node('progress');bar.max=100;bar.value=currentRank.progress*100;
        bar.setAttribute('aria-label','Progreso de división');
        detail.append(bar,node('small',state.pr===config.maxPR?'PR máximos · supera tu récord':
          number(currentRank.next-state.pr)+' PR al siguiente ascenso o meta'));
        heading.append(badge(currentRank),detail);contents.append(heading);
        contents.append(node('p','Temporada '+(state.season+1)+' · Termina el '+date.format(seasonEnd(state.season))+
          ' · Mejor puntuación '+(state.record?number(state.record):'—')));
        contents.append(node('h3','Tu liga'));
        contents.append(table([{id:'player'},...profiles],profiles,false));
      }
      if(tab==='leagues'){
        contents.append(node('h3','Ligas y divisiones'));
        const grid=node('ul',undefined,'rank-league-grid');
        for(const [index,league] of leagues.entries()){
          const item=node('li');
          const end=leagues[index+1]?leagues[index+1].start-1:config.maxPR;
          item.append(badge(league),node('strong',league.name),
            node('span',league.start+'–'+end+' PR'+(index<5?' · IV a I':'')));
          grid.append(item);
        }
        contents.append(grid,node('p','Clasifica hasta que Trakatra te atrape. El puesto concede entre +38 y −38 PR. '+
          'La puntuación suma metros y desafíos limpios. Las zonas de ascenso y descenso indican tu posición. '+
          'Cambias de división al cruzar el umbral de PR. Herpes X2 sigue activo en el marcador arcade. '+
          'Entrenamiento utiliza las reglas Ranked sin cambiar los PR ni otorgar recompensas de temporada.'));
      }
      if(tab==='history'){
        contents.append(node('h3','Historial de rondas'));
        if(!state.history.length)contents.append(node('p','Tus resultados aparecerán aquí al terminar una ronda.'));
        for(const round of [...state.history].reverse()){
          const player=round.entries.find(entry=>entry.id==='player');
          const button=node('button','T'+(round.season+1)+' · '+(player?player.place+'º · '+number(player.score)+' puntos':'Abandono')+
            ' · '+signed(round.after-round.before)+' PR','utility rank-record');
          button.type='button';
          button.addEventListener('click',()=>{result=round;draw('result');});
          contents.append(button);
        }
      }
      if(tab==='prizes'){
        contents.append(node('h3','Recompensas de temporada'));
        contents.append(node('p','Cada 28 días, tu mejor liga desbloquea un emblema y título conmemorativos.'));
        for(const prize of [...state.prizes].reverse()){
          const league=leagues[prize.league], item=node('p',undefined,'rank-prize');
          item.append(badge(league),node('span','Temporada '+(prize.season+1)+' · '+league.title));contents.append(item);
        }
        contents.append(node('h3','Temporadas cerradas'));
        if(!state.archive.length)contents.append(node('p','Tu archivo se abrirá al finalizar tu primera temporada.'));
        for(const entry of [...state.archive].reverse())
          contents.append(node('p','Temporada '+(entry.season+1)+' · Mejor '+rank(entry.best).label+' · '+number(entry.final)+' PR'));
      }
    }
    async function open(tab='league',value=null){
      try{
        await progress.refreshRanked();
        result=value;
        say('');
        draw(tab);
        if(!dialog.open)dialog.showModal();
      }catch{say('No se pudo leer el progreso.');if(!dialog.open)dialog.showModal();}
    }
    async function action(run){
      get('rank-practice').disabled=get('rank-resume').disabled=get('rank-abandon').disabled=true;
      say('Preparando carrera…');
      try{
        if(await run())dialog.close();
        else {await progress.refreshRanked();draw(current);say('La ronda sigue pendiente.');}
      }catch(error){draw(current);say(error.message||'No se pudo guardar la ronda.');}
      finally{get('rank-abandon').disabled=false;}
    }
    for(const tab of tabs)get('rank-nav-'+tab).addEventListener('click',()=>draw(tab));
    get('open-rank').addEventListener('click',()=>open());
    get('close-rank').addEventListener('click',()=>dialog.close());
    get('rank-practice').addEventListener('click',()=>action(practice));
    get('rank-resume').addEventListener('click',()=>action(()=>resume(progress.state.ranked.pending)));
    get('rank-abandon').addEventListener('click',async()=>{
      const round=progress.state.ranked.pending;
      if(!round||!window.confirm('¿Abandonar la ronda iniciada? Se descontarán hasta 38 PR y no podrás retomarla.'))return;
      try{
        const summary=await abandon(round.id);
        changed();
        if(summary){result=summary;draw('result');}
        else {draw('league');say('La ronda ya se había resuelto.');}
      }catch(error){say(error.message);}
    });
    function download(copy,name){
      const url=URL.createObjectURL(new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}));
      const link=node('a');link.href=url;link.download=name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
    get('progress-export').addEventListener('click',async()=>{
      try{await progress.refresh();download(progress.exportCopy(),'boyberry-progreso.json');}
      catch{get('progress-status').textContent='No se pudo preparar la copia.';}
    });
    get('progress-backup').addEventListener('click',()=>{
      const copy=progress.readBackup();
      if(copy)download(copy,'boyberry-respaldo-anterior.json');
      else get('progress-status').textContent='Aún no hay un respaldo anterior.';
    });
    get('progress-import').addEventListener('change',async event=>{
      const field=event.currentTarget,file=field.files[0],message=get('progress-status');
      field.value='';
      if(!file)return;
      try{
        if(file.size>20*1024*1024)throw new Error('La copia supera los 20 MB.');
        const copy=JSON.parse(await file.text());
        if(!window.confirm('¿Reemplazar el progreso de este dispositivo? Se conservará una copia del perfil anterior.'))return;
        await progress.importCopy(copy);
        changed();
        message.textContent='Progreso importado. Puedes descargar el respaldo anterior.';
      }catch(error){message.textContent=error instanceof SyntaxError?'El archivo no contiene una copia válida.':error.message;}
    });
    get('gameover-rank').addEventListener('click',()=>open(result?'result':'league',result));
    get('rank-skip').addEventListener('click',()=>dialog.classList.add('skip-motion'));
    dialog.addEventListener('close',()=>dialog.classList.remove('skip-motion'));
    return {get opened(){return dialog.open;},open,renderResults,remember(value){result=value;}};
  }
  window.makeBoyberryRankedUI=makeRankedUI;
  window.makeBoyberryLiveRankUI=makeLiveRankUI;
})();
