/* Relay GitHub inbox reader: no browser credentials or write tokens. */
(async function(){
 const source='https://api.github.com/repos/reeahna/relay/contents/data/inbox.json?ref=main';
 const note=document.createElement('div');
 note.style.cssText='padding:12px 5%;background:#e9f1ff;color:#203760;font-size:14px';
 note.textContent='Loading shared GitHub inbox…';
 document.querySelector('header').after(note);
 async function refresh(){
  try{
   const response=await fetch(source+'&t='+Date.now(),{headers:{Accept:'application/vnd.github.raw+json'},cache:'no-store'});
   if(!response.ok)throw Error('GitHub returned '+response.status);
   const data=await response.json();
   if(!data||!Array.isArray(data.items))throw Error('Invalid inbox data');
   items=data.items.map(x=>({id:x.id,project:x.project||'General',title:x.title||'Untitled',detail:x.detail||'',link:x.link||'',review:x.review||'Unread',work:x.work||'In progress',owner:x.owner||'ChatGPT',archived:!!x.archived,updated:x.updated||new Date().toISOString()}));
   render();
   document.querySelectorAll('#items select,#items button[data-archive]').forEach(el=>el.disabled=true);
   note.textContent='Shared inbox synced from GitHub (read-only website). Edit records through GitHub; refresh to see updates.';
  }catch(err){
   note.textContent='Shared inbox unavailable: '+err.message+'. The repository must be public and the inbox merged to main.';
  }
 }
 // Browser-based editing is intentionally disabled: GitHub Pages cannot safely store write credentials.
 ['add','import','export'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});
 const link=document.createElement('a');link.href='https://github.com/reeahna/relay/edit/main/data/inbox.json';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Edit shared inbox on GitHub';link.style.cssText='display:inline-block;padding:10px;margin:0 8px 0 0';document.querySelector('.controls').append(link);
 const refreshButton=document.createElement('button');refreshButton.textContent='Refresh from GitHub';refreshButton.onclick=refresh;document.querySelector('.controls').append(refreshButton);
 // Intercept changes in capture phase before the prototype's local persistence handlers.
 document.getElementById('items').addEventListener('change',e=>{e.preventDefault();e.stopImmediatePropagation();refresh()},true);
 document.getElementById('items').addEventListener('click',e=>{if(e.target.closest('[data-archive]')){e.preventDefault();e.stopImmediatePropagation()}},true);
 await refresh();
})();
