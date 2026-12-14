(()=>{
  if(location.hostname!=='origamipenguin.com'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
  function record(event,target){
    fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,target}),keepalive:true,credentials:'omit'}).catch(()=>{});
  }
  const page=location.pathname.replace(/\.html$/,'').replace(/\/$/,'')||'/';
  record('page_view',page);
  function category(){
    const label = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    const campaign = {pinterest:'Pinterest',youtube:'YouTube',google:'Google'};
    if(Object.hasOwn(campaign,label)) return campaign[label];
    if(!document.referrer) return 'Direct or unknown';
    const host=new URL(document.referrer).hostname;
    const from=domain=>host===domain||host.endsWith('.'+domain);
    if(from('origamipenguin.com')) return null;
    if(from('pinterest.com')||from('pin.it')||from('pinterest.ca')||from('pinterest.co.uk')) return 'Pinterest';
    if(from('youtube.com')||from('youtu.be')) return 'YouTube';
    if(/^([a-z0-9-]+[.])*google[.](com|[a-z]{2}|co[.][a-z]{2}|com[.][a-z]{2})$/.test(host)) return 'Google';
    if(['edtechdir.com','edtechcurrent.com','class6x.com','thehomeschoolsource.com','freehomeschooldeals.com','learningonlineblog.com','ed-tech-hub.com','homeschoolprintablesforfree.com'].some(from)) return 'Directories';
    return 'Other';
  }
  const source=category();
  if(source) record('source:'+source,page);
  if(document.querySelector('script[src*="/js/toolkit.js"],script[src*="/js/classroom.js"]')){
    document.addEventListener('submit',e=>{if(e.target.closest('.tk'))record('tool_action',page)},true);
    document.addEventListener('click',e=>{
      if(e.target.closest('#make')) record('tool_action',page);
      if(e.target.closest('#print')) record('tool_print',page);
    },true);
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');if(!link)return;
    const url=new URL(link.href,location.href);
    if(url.origin===location.origin&&url.pathname.startsWith('/resources/')&&url.pathname.endsWith('.pdf'))record(link.hasAttribute('download')?'resource_download':'resource_preview',url.pathname);
    else if(link.closest('.book-card')&&/(^|\.)amazon\.com$/.test(url.hostname)){const asin=url.pathname.match(/\/dp\/([A-Z0-9]{10})(?:\/|$)/);if(asin)record('book_click',asin[1]);}
  });
  document.addEventListener('opp:video-select',event=>{if(typeof event.detail?.id==='string')record('video_select',event.detail.id);});
})();
