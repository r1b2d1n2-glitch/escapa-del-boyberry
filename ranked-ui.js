(() => {
  const {config,leagues,rank,seasonEnd}=window.boyberryRankRules;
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
      if(showResults)row.append(node('td',entry.place+'º'));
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
  function makeRankedUI(progress,{start,practice,resume,abandon,changed}){
    const get=id=>document.getElementById(id);
    const dialog=get('rank-dialog'), contents=get('rank-contents'), status=get('rank-status');
    const tabs=['league','leagues','history','prizes'];
    let current='league', result=null;
    const say=message=>{status.textContent=message;};
    function draw(tab){
      current=tab;
      const state=progress.state.ranked, currentRank=rank(state.pr), profiles=state.groups[currentRank.key]||[];
      for(const name of tabs)get('rank-nav-'+name).setAttribute('aria-pressed',String(name===tab));
      get('rank-play').disabled=Boolean(state.pending);
      get('rank-practice').disabled=Boolean(state.pending);
      get('rank-recover').hidden=!state.pending;
      get('rank-resume').disabled=!state.pending||!resume(state.pending,true);
      contents.textContent='';
      if(tab==='result'){
        const mine=result.entries.find(entry=>entry.id==='player');
        const gained=result.after-result.before;
        const previous=rank(result.before), next=rank(result.after);
        const title=previous.key<next.key?'Ascenso a '+next.label:
          previous.key>next.key?'Descenso a '+next.label:'Resultados de la ronda';
        contents.append(node('h3',title,'rank-result-title'));
        if(mine)contents.append(node('p',mine.place+'º · '+number(mine.score)+' puntos · '+signed(gained)+' PR'));
        else contents.append(node('p','Abandono · '+signed(gained)+' PR aplicados'));
        contents.append(node('p',number(result.after)+' PR · '+next.label+
          (result.after===config.maxPR?' · Récord personal como próximo objetivo':
            ' · Próximo umbral '+number(next.next)+' PR')));
        if(mine)contents.append(table(result.entries,result.profiles,true));
      }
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
        contents.append(grid,node('p','Las rondas duran hasta 3 minutos. El puesto concede entre +38 y −38 PR. '+
          'Tu puntuación suma metros y 4 puntos por desafío limpio, hasta 240 puntos extra. '+
          'Los poderes aparecen con un intervalo un 55 % mayor. Herpes X2 sigue activo en el marcador arcade. '+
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
      get('rank-play').disabled=get('rank-practice').disabled=true;
      try{
        if(await run())dialog.close();
        else {await progress.refreshRanked();draw(current);say('La ronda sigue pendiente.');}
      }catch(error){draw(current);say(error.message||'No se pudo guardar la ronda.');}
    }
    for(const tab of tabs)get('rank-nav-'+tab).addEventListener('click',()=>draw(tab));
    get('open-rank').addEventListener('click',()=>open());
    get('close-rank').addEventListener('click',()=>dialog.close());
    get('rank-play').addEventListener('click',()=>action(start));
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
    return {get opened(){return dialog.open;},open,remember(value){result=value;}};
  }
  window.makeBoyberryRankedUI=makeRankedUI;
})();
