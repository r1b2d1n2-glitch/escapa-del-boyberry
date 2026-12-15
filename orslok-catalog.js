(() => {
  'use strict';
  // This is an additive catalogue. Existing Trakatra IDs and prices are untouched.
  const prices = Object.freeze({common:100,uncommon:175,rare:250,epic:500,legend:1000});
  const tiers = Object.freeze([
    {id:'common',name:'Común',price:prices.common,weight:40,color:'#c5d6cd'},
    {id:'uncommon',name:'Poco común',price:prices.uncommon,weight:30,color:'#80e4aa'},
    {id:'rare',name:'Rara',price:prices.rare,weight:20,color:'#62bfff'},
    {id:'epic',name:'Épica',price:prices.epic,weight:8,color:'#ce94ff'},
    {id:'legend',name:'Legendaria',price:prices.legend,weight:2,color:'#ffca72'}
  ].map(Object.freeze));
  const tierById = new Map(tiers.map(tier=>[tier.id,tier]));
  // Five independently recognisable silhouettes in each family. Every entry
  // becomes a recipe of real meshes bound to the existing runner pivots.
  const definitions = [
    ['urbano','Urbano',[
      ['sudadera','Sudadera','hoodie','cargo','none','hood','sneaker'],
      ['universitario','Universitario','varsity','straight','cap','letter','sneaker'],
      ['skater','Skater','oversize','shorts','beanie','skateboard','skate'],
      ['cargo','Cargo','utility','cargo','bucket','cargo','boot'],
      ['grafiti','Grafiti','bomber','baggy','cap-back','spray','skate']
    ]],
    ['deportivo','Deportivo',[
      ['running','Running','singlet','shorts','visor','race-number','runner'],
      ['futbol','Fútbol','jersey','shorts','headband','football','cleat'],
      ['baloncesto','Baloncesto','basket','long-shorts','headband','basketball','high'],
      ['tenis','Tenis','polo','shorts','visor','racket','runner'],
      ['carreras','Piloto de carreras','racing','straight','race-helmet','race','boot']
    ]],
    ['retro','Retro',[
      ['ochenta','Años 80','tracksuit','track','headband','boombox','high'],
      ['noventa','Años 90','denim','baggy','cap-back','cassette','skate'],
      ['arcade','Arcade','arcade','straight','headphones','arcade','high'],
      ['pixel','Pixel','pixel','pixel','pixel-cap','pixel','pixel'],
      ['disco','Disco','disco','flare','afro-band','disco','platform']
    ]],
    ['futurista','Futurista',[
      ['cyberpunk','Cyberpunk','cyber-coat','cargo','cyber-ear','cyber','boot'],
      ['ciborg','Cíborg','cyborg','armor','none','cyborg','armor'],
      ['espacial','Explorador espacial','space','space','space-helmet','oxygen','space'],
      ['drones','Piloto de drones','flight','cargo','drone-goggles','drone','boot'],
      ['neon','Armadura neón','neon-armor','armor','neon-helmet','neon','armor']
    ]],
    ['fantasia','Fantasía',[
      ['ninja','Ninja','ninja','wrap','ninja-band','ninja','soft'],
      ['samurai','Samurái','samurai','armor','kabuto','samurai','armor'],
      ['pirata','Pirata','pirate','straight','tricorn','pirate','boot'],
      ['mago','Mago','wizard','robe','wizard-hat','spellbook','soft'],
      ['caballero','Caballero','knight','armor','knight-helmet','knight','armor']
    ]],
    ['profesiones','Profesiones',[
      ['cientifico','Científico','labcoat','straight','lab-goggles','flasks','shoe'],
      ['mecanico','Mecánico','overalls','cargo','cap','tools','boot'],
      ['cocinero','Cocinero','chef','straight','toque','chef','shoe'],
      ['bombero','Bombero','firefighter','fire','fire-helmet','tank','boot'],
      ['repartidor','Repartidor','delivery','cargo','bike-helmet','delivery','runner']
    ]],
    ['cartoon','Disfraces cartoon',[
      ['dinosaurio','Dinosaurio','dinosaur','costume','dino-hood','dinosaur','claw'],
      ['robot','Robot','robot','robot','robot-cap','robot','robot'],
      ['platano','Plátano','banana','costume','banana-tip','banana','soft'],
      ['calabaza','Calabaza','pumpkin','costume','pumpkin-stem','pumpkin','claw'],
      ['nieve','Muñeco de nieve','snowman','costume','top-hat','snowman','soft']
    ]]
  ];
  const editions = Object.freeze([
    {name:'Paseo',a:'wrist-bands',b:'ankle-straps',finish:'flat',base:'#385d8e',trim:'#f5cf7a',dark:'#172b45',pattern:'stripe'},
    {name:'Circuito',a:'elbow-pads',b:'knee-pads',finish:'ankle',base:'#844a50',trim:'#f3ede1',dark:'#3a2536',pattern:'check'},
    {name:'Horizonte',a:'forearm-wraps',b:'epaulettes',finish:'toe',base:'#39836c',trim:'#b5f2d8',dark:'#1f3b3e',pattern:'blocks'},
    {name:'Turno noche',a:'gloves',b:'boot-collars',finish:'heel',base:'#4b477a',trim:'#e2b4ff',dark:'#272039',pattern:'zigzag'},
    {name:'Expedición',a:'twin-pouches',b:'brow-goggles',finish:'lace',base:'#ab6840',trim:'#ffdf9a',dark:'#493a29',pattern:'stripe'},
    {name:'Frecuencia',a:'crossbody',b:'wrist-display',finish:'plate',base:'#247995',trim:'#8fe7ee',dark:'#173e57',pattern:'circuit'},
    {name:'Festival',a:'scarf',b:'shoulder-badges',finish:'wing',base:'#ac477c',trim:'#ffe1a0',dark:'#4e2a53',pattern:'dots'},
    {name:'Órbita',a:'utility-vest',b:'calf-packs',finish:'double',base:'#506082',trim:'#c7e9ff',dark:'#252e4e',pattern:'orbit'},
    {name:'Prisma',a:'shoulder-plate',b:'shin-guards',finish:'spike',base:'#38756e',trim:'#a7ffb5',dark:'#203d45',pattern:'diamonds'},
    {name:'Edición maestra',a:'collar-crest',b:'hip-canisters',finish:'halo',base:'#594a84',trim:'#ffd889',dark:'#28213d',pattern:'circuit'}
  ].map(Object.freeze));
  const themes={
    sudadera:['#264c4a','#a8f0bf','#203b41'],universitario:['#7b3448','#f4e3ba','#263954'],skater:['#d58c45','#f4e6cb','#3e5a56'],cargo:['#65734a','#d6d3ac','#3c4733'],grafiti:['#6d4c96','#ff8ac6','#273c57'],
    running:['#ce5b47','#fff1cb','#293c50'],futbol:['#237564','#fff4d9','#28715c'],baloncesto:['#d37b2c','#f5e1b5','#b46528'],tenis:['#e1ead5','#44836b','#f0eadb'],carreras:['#b93744','#e9e9d8','#a62f3e'],
    ochenta:['#714b94','#7de6d7','#3c6585'],noventa:['#3d6991','#d5d9bb','#294d71'],arcade:['#267c85','#f794c3','#39476c'],pixel:['#5f52a4','#83e7e4','#4a428a'],disco:['#dedccb','#e2b269','#e4dfce'],
    cyberpunk:['#273640','#69ead7','#222f3b'],ciborg:['#606f83','#79d5fa','#3a4b60'],espacial:['#d8e6e2','#f1a86c','#bac9ca'],drones:['#4e6260','#eabc69','#35494e'],neon:['#35465b','#83f7b3','#23344b'],
    ninja:['#34313b','#da6969','#343640'],samurai:['#863642','#e9c47d','#4b3546'],pirata:['#693648','#ead7ab','#3c415a'],mago:['#574888','#e5c573','#4b3b76'],caballero:['#536b91','#e5cf93','#3e5071'],
    cientifico:['#c9e6de','#64b9ac','#3b535d'],mecanico:['#315d7b','#efa465','#284b67'],cocinero:['#e9e5d6','#6b7c8a','#3e4752'],bombero:['#a84b37','#efcf69','#6f3f35'],repartidor:['#38775a','#e8dda1','#344a45'],
    dinosaurio:['#64a34a','#cfdf81','#5c8f49'],robot:['#9ab4c3','#82e8da','#6a8c9a'],platano:['#f4cc4e','#fff09a','#695a37'],calabaza:['#e77b28','#a6ca69','#536c40'],nieve:['#ebf5f4','#a9364e','#d1e5e3']
  };
  const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
  const freeze = object => {
    if(object && typeof object==='object' && !Object.isFrozen(object)){
      Object.freeze(object);
      for(const value of Object.values(object))freeze(value);
    }
    return object;
  };
  const families = [];
  const sets = [];
  const skins = [];
  for(const [familyId,familyName,items] of definitions){
    const family=Object.freeze({id:familyId,name:familyName});
    families.push(family);
    items.forEach(([setId,setName,top,pants,head,signature,shoe],setIndex)=>{
      const set=Object.freeze({id:familyId+'-'+setId,name:setName,familyId});
      sets.push(set);
      editions.forEach((edition,variant)=>{
        const rarity=variant<4?'common':variant<7?'uncommon':variant<9?'rare':setIndex===4?'legend':'epic';
        const tier=tierById.get(rarity);
        const id='orslok-'+familyId+'-'+setId+'-'+String(variant+1).padStart(2,'0');
        const costume=familyId==='cartoon';
        // Costume signature colours survive the palette variations.
        const costumeColors={dinosaur:'#64a34a',robot:'#9ab4c3',banana:'#f4cc4e',pumpkin:'#e77b28',snowman:'#ebf5f4'};
        const theme=themes[setId];
        const tint=variant===0?0:[0,.16,.22,.21,.18,.27,.25,.20,.29,.26][variant];
        const main=costume?costumeColors[top]:mix(theme[0],edition.base,tint);
        const secondary=mix(theme[2],edition.base,tint);
        const trim=mix(theme[1],edition.trim,variant===0?0:.45);
        const recipe=freeze({
          version:1,id,setId:set.id,
          garments:{top,pants,head,signature,shoe,shoeFinish:edition.finish},
          modules:[edition.a,edition.b],
          materials:{main,secondary,trim,dark:edition.dark,pattern:edition.pattern,
            metal:familyId==='futurista'||['samurai','knight','robot'].includes(top),
            glow:rarity==='legend'?.26:rarity==='epic'?.12:0},
          animation:{accent:rarity==='legend'?'pulse':rarity==='epic'?'breathe':'none'},
          anchors:['body','head','left.shoulder','right.shoulder','left.elbow','right.elbow','left.hip','right.hip','left.knee','right.knee','left.foot','right.foot']
        });
        skins.push(freeze({id,target:'orslok',name:setName+' · '+edition.name,item:setName,edition:edition.name,
          family,familyId,familyName,set,setId:set.id,setName,variant:variant+1,tier,rarity,price:tier.price,
          base:main,trim,top,cut:pants,pattern:edition.pattern,recipe,
          thumbnail:{recipeId:id,angle:Math.PI+.38,width:160,height:200},
          preview:{recipeId:id,angle:Math.PI+.38,scale:1,rig:'orslok-original'},
          description:setName+' · '+edition.name+' · '+familyName+' · Solo apariencia'
        }));
      });
    });
  }
  // Excludes palette and names: all 350 combinations must be different in geometry.
  const visualSignature=skin=>JSON.stringify([skin.recipe.garments,skin.recipe.modules]);
  const byId=new Map(skins.map(skin=>[skin.id,skin]));
  if(skins.length!==350||byId.size!==350||new Set(skins.map(visualSignature)).size!==350)
    throw new Error('El catálogo de Orslok debe contener 350 recetas visuales únicas.');
  window.boyberryOrslokCatalog=Object.freeze({skins:Object.freeze(skins),tiers,prices,byId,
    families:Object.freeze(families),sets:Object.freeze(sets),editions,visualSignature,
    describe:skin=>skin?.description||'Orslok · Atuendo original · Misma silueta y animaciones'
  });
})();
