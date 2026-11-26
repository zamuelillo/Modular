window.__autoConfirm=true;
(()=>{
  const store=new Map(); const listeners=[]; // {coll, cb, seen:Set}
  const parent=p=>p.split("/").slice(0,-1).join("/");
  const mkSnap=(path)=>{const d=store.get(path); return {id:path.split("/").pop(),exists:!!d,data:()=>d?JSON.parse(JSON.stringify(d)):undefined,metadata:{fromCache:false,hasPendingWrites:false}};};
  function emit(coll){listeners.filter(l=>l.coll===coll&&l.alive).forEach(l=>{
    const docs=[...store.keys()].filter(k=>parent(k)===coll).sort().map(mkSnap);
    const changes=[]; const ids=new Set(docs.map(d=>d.id));
    docs.forEach(d=>{const j=JSON.stringify(d.data()); if(!l.seen.has(d.id)) changes.push({type:"added",doc:d}); else if(l.seen.get(d.id)!==j) changes.push({type:"modified",doc:d}); l.seen.set(d.id,j);});
    [...l.seen.keys()].forEach(id=>{if(!ids.has(id)){changes.push({type:"removed",doc:{id,exists:true,data:()=>({}),metadata:{}}}); l.seen.delete(id);}});
    if(changes.length||l.first){l.first=false; setTimeout(()=>l.alive&&l.cb({docs,size:docs.length,empty:!docs.length,docChanges:()=>changes,metadata:{fromCache:false,hasPendingWrites:false}}),5);}
  });}
  const docRef=path=>({id:path.split("/").pop(),path,
    get:async()=>mkSnap(path),
    set:async(data)=>{window.__writes=(window.__writes||0)+1; store.set(path,JSON.parse(JSON.stringify(data))); setTimeout(()=>emit(parent(path)),1);},
    update:async(data)=>{store.set(path,Object.assign(store.get(path)||{},data)); setTimeout(()=>emit(parent(path)),1);},
    delete:async()=>{store.delete(path); setTimeout(()=>emit(parent(path)),1);},
    collection:(c)=>collRef(path+"/"+c)});
  const collRef=path=>({path,doc:(id)=>docRef(path+"/"+(id||Math.random().toString(36).slice(2))),
    get:async()=>{const docs=[...store.keys()].filter(k=>parent(k)===path).sort().map(mkSnap); return {docs,size:docs.length,empty:!docs.length,docChanges:()=>[],metadata:{fromCache:false}};},
    onSnapshot:(cb,err)=>{const l={coll:path,cb,seen:new Map(),alive:true,first:true}; listeners.push(l); setTimeout(()=>emit(path),3); return ()=>{l.alive=false;};}});
  const db={doc:docRef,collection:collRef};
  const user={id:async()=>"u_test",profiles:async ids=>Object.fromEntries([].concat(ids).map(i=>[i,{id:i,name:i==="u_test"?"Usuario Prueba":""}]))};
  window.__store=store; window.__emitExternal=(path,data)=>{if(data===null) store.delete(path); else store.set(path,data); emit(parent(path));};
  window.claude={use:async(n)=>{await new Promise(r=>setTimeout(r,20)); return n==="db"?db:n==="user"?user:null;}};
})();
(()=>{ const prev=window.claude.use; window.__saved=[]; window.__assets={};
 const downloads={save:async({filename,data})=>{let size=typeof data==="string"?data.length:(data.size||data.byteLength); let text=null; if(typeof data==="string") text=data; let b64=null; if(data instanceof Blob){text=await data.text(); const u=new Uint8Array(await data.arrayBuffer()); let bin=""; for(let i=0;i<u.length;i+=32768) bin+=String.fromCharCode.apply(null,u.subarray(i,i+32768)); b64=btoa(bin);} window.__saved.push({filename,size,text,b64}); return {status:"saved"};}};
 const assets={upload:async(blob,opt)=>{const id=Math.random().toString(36).slice(2).padEnd(32,"0").slice(0,32); window.__assets[id]=blob; return {id,url:"/_blob/"+id,sizeBytes:blob.size,contentType:(opt&&opt.type)||blob.type};}};
 window.claude={use:async n=>n==="downloads"?downloads:n==="assets"?assets:prev(n)};})();
