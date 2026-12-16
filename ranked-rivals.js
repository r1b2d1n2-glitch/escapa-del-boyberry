(() => {
  const {randomFor,seedNumber,rules}=window.boyberryRules;
  const {performance}=window.boyberryRankRules;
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
  // Every rival covers the same elapsed time as the player. A seeded steady
  // pace models execution, while periodic surges and setbacks let places swap.
  // The ramps and oscillations are bounded and evaluated in constant time.
  function createRace(round,profiles=round.profiles) {
    const {initialSpeed,maxSpeed,acceleration}=rules;
    const rampTime=Math.log(maxSpeed/initialSpeed)/acceleration;
    const rampMeters=(maxSpeed-initialSpeed)/acceleration;
    const entrants=profiles.map(profile=>{
      const random=randomFor(seedNumber([round.seed,profile.id].join(':')));
      const style=styles[profile.style];
      const form=(random()-.5)*(1-profile.regularity)*.17;
      return {
        id:profile.id,
        pace:.83+.23*profile.skill+form+style.tempo*.09,
        cleanRate:.014+.027*profile.skill-style.risk*.14,
        errorRate:Math.max(.009,.051-.040*profile.skill+style.risk*.35),
        amplitude:2+11*(1-profile.regularity)+style.tempo*25,
        frequency:.071+random()*.054,phase:random()*Math.PI*2,
        offset:random()
      };
    });
    function sample(seconds){
      const time=Number.isFinite(seconds)?Math.max(0,seconds):0;
      const base=time<=rampTime?initialSpeed*Math.expm1(time*acceleration)/acceleration:
        rampMeters+(time-rampTime)*maxSpeed;
      return entrants.map(({id,pace,cleanRate,errorRate,amplitude,frequency,phase,offset})=>{
        const momentum=amplitude*(Math.sin(time*frequency+phase)-Math.sin(phase));
        const distance=Math.min(time*maxSpeed*1.25,Math.max(0,base*pace+momentum));
        return {id,...performance({distance,clean:distance*cleanRate,errors:time*errorRate+offset,seconds:time})};
      });
    }
    return {sample};
  }
  window.boyberryRivals={roster,createRace,styles};
})();
