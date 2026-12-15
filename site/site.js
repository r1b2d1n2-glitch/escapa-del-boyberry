(async () => {
  const valid=url=>{
    try {
      const parsed=new URL(url);
      return parsed.protocol==='https:'&&parsed.hostname==='github.com'&&parsed.pathname.includes('/releases/');
    } catch {return false;}
  };
  try {
    const response=await fetch('version.json',{cache:'no-cache'});
    if(!response.ok)throw new Error('version.json');
    const info=await response.json();
    if(/^\d+\.\d+\.\d+$/.test(info.version))
      document.querySelectorAll('[data-version]').forEach(label=>{label.textContent=info.version;});
    for(const card of document.querySelectorAll('[data-platform]')){
      const status=card.querySelector('.download-state');
      const asset=info.assets?.[card.dataset.platform];
      if(valid(asset?.url)){
        const link=document.createElement('a');
        link.className='button';
        link.href=asset.url;
        link.download=asset.name;
        link.textContent='Descargar';
        status.replaceWith(link);
      }else if(info.status==='unverified')status.textContent='Disponibilidad sin verificar';
    }
    for(const [id,url] of [['release',info.release],['checksums',info.checksums]]){
      if(!valid(url))continue;
      const link=document.getElementById(id);
      link.href=url;
      link.hidden=false;
      document.getElementById('release-links').hidden=false;
    }
  }catch{
    document.querySelectorAll('.download-state').forEach(label=>{label.textContent='Disponibilidad sin verificar';});
  }
})();
