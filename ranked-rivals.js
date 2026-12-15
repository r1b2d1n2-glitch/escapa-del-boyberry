(() => {
  const {create,randomFor,seedNumber,speedAt}=window.boyberryRules;
  const {config,performance}=window.boyberryRankRules;
  const aliases=['Vela Prisma','Píxel Siete','Nube Lima','Tiza Lunar','Zeta Cobre','Seda Cero',
    'Siroco Menta','Radar Ámbar','Órbita Mora','Neón Tundra','Eco Marfil','Trébol Voltio',
    'Marea Cobalto','Pomelo Luz','Lince Nácar','Nudo Coral','Grillo Solar','Duna Jade','Bruma Delta'];
  const colors=['#f5c27b','#92f2c3','#a9bfff','#ff92b0','#c7a6ff','#c6ed81'];
  const avatars=['△','◐','✷','◇','✚','◉','⌁'];
  const styles=[
    {name:'Constante',risk:0,tempo:.05,pickup:.69},
    {name:'Arriesgado',risk:.048,tempo:.15,pickup:.82},
    {name:'Técnico',risk:-.025,tempo:.04,pickup:.73},
    {name:'Conservador',risk:-.014,tempo:.03,pickup:.49}
  ];
  function roster(season,key) {
    const random=randomFor(seedNumber('grupo:'+season+':'+key));
    const offset=Math.floor(random()*aliases.length);
    return aliases.map((_,i)=>({
      id:season+'-'+key+'-'+i, alias:aliases[(i+offset)%aliases.length], avatar:avatars[(i+offset)%avatars.length],
      color:colors[(i+Math.floor(random()*colors.length))%colors.length], style:i%styles.length,
      skill:.24+.40*key/21+.25*random(), regularity:.43+.20*key/21+.26*random()
    }));
  }
  function course(seed,key) {
    const profile=window.boyberryDifficulty.profile('ranked',key);
    const power=window.boyberryPowers;
    const spawner=power.createSpawner(seed,randomFor,profile.powerSpacing);
    const generator=create(seed,{profile});
    const route=window.boyberryRoute.create(seed);
    const planMilk=window.makeBoyberryMilkPlanner();
    const rows=[
      {distance:22,safe:1,obstacles:[{lane:1,type:'low'}]},
      {distance:36,safe:1,obstacles:[{lane:1,type:'high'}]},
      {distance:50,safe:2,obstacles:[{lane:1,type:'wall'}]}
    ];
    while(generator.distance<config.duration*30){
      const row=generator.next();
      const projectile=planMilk(row,route);
      rows.push({...row,projectile,obstacles:projectile?[]:row.obstacles,
        pickup:spawner.reserve(row,speedAt(row.distance)*window.boyberryRules.limits.turboReserve)});
    }
    return rows;
  }
  function simulate(round,profiles) {
    const rows=course(round.seed,round.group);
    const { definitions, speedBonus }=window.boyberryPowers.config;
    return profiles.map(profile=>{
      const random=randomFor(seedNumber([round.season,round.group,round.number,profile.id].join(':')));
      const style=styles[profile.style];
      const form=(random()-.5)*(1-profile.regularity)*.37;
      let seconds=0,distance=0,errors=0,clean=0,lastHit=-Infinity,previousLane=1;
      let turbo=0,flight=0,shield=0;
      for(const row of rows){
        const velocity=speedAt(distance);
        const length=row.distance-distance;
        // Reserve acceleration time and spend the remaining travel budget at
        // base speed. An opponent cannot gain more speed than a real turbo.
        const bonus=Math.max(0,turbo-seconds-.35)*velocity*speedBonus;
        const travel=Math.max(length/(velocity*(1+speedBonus)),(length-bonus)/velocity);
        if(seconds+travel>=config.duration){
          const remaining=config.duration-seconds;
          const boosted=Math.min(remaining,Math.max(0,turbo-seconds-.35));
          distance=Math.min(row.distance,distance+remaining*velocity+boosted*velocity*speedBonus);
          seconds=config.duration;
          break;
        }
        seconds+=travel;
        distance=row.distance;
        const threats=row.projectile?1:row.obstacles.length;
        const jumpInDifficulty=Math.min(.09,distance/25000);
        const mobile=row.obstacles.some(item=>item.type==='mobile')?.03:0;
        const risk=Math.max(.012,.142-.146*(profile.skill+form)+jumpInDifficulty+
          style.risk+(threats===2?.028:0)+mobile+Math.abs(previousLane-row.safe)*.009);
        previousLane=row.safe;
        const missed=threats>0&&random()<risk&&seconds>=turbo&&seconds>=flight;
        if(missed&&seconds>=shield){
          errors++;
          if(!row.projectile && (seconds-lastHit<4.8||random()<risk*(1.9+style.tempo*3)))break;
          if(!row.projectile){lastHit=seconds;seconds=Math.min(config.duration,seconds+.25);}
        }else if(threats){
          if(missed)shield=0;
          else if(seconds>=flight)clean++;
        }
        if(row.pickup&&random()<style.pickup*(.84+profile.skill*.16)&&seconds<config.duration){
          const id=row.pickup.id;
          const expiry=seconds+definitions[id].duration;
          if(id==='turbo'){turbo=expiry;flight=0;}
          if(id==='jetpack'){flight=expiry;turbo=0;}
          if(id==='shield')shield=expiry;
        }
        if(seconds>=config.duration)break;
      }
      return {id:profile.id,...performance({distance,clean,errors,seconds})};
    });
  }
  window.boyberryRivals={roster,simulate,styles};
})();
