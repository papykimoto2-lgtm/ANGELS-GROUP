/* Circuit direct : date de versement du livreur (facultative) — mémorisée, bornée, sans écriture de caisse. Usage : node tests/circuit-direct-versement.js */
const {chromium}=require(process.env.PLAYWRIGHT||"playwright");
const http=require("http"),fs=require("fs"),path=require("path");const root=path.resolve(__dirname,"..");
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end("404")}r.writeHead(200,{"Content-Type":u.endsWith(".html")?"text/html; charset=utf-8":"application/javascript"});fs.createReadStream(f).pipe(r)});
(async()=>{
 await new Promise(ok=>srv.listen(0,"127.0.0.1",ok));const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});const p=await (await b.newContext({viewport:{width:1100,height:900}})).newPage(),E=[];
 p.on("pageerror",e=>E.push(e.message));p.on("dialog",d=>d.accept());
 await p.goto(base+"/distribution.html");await p.waitForTimeout(300);
 const r=await p.evaluate(()=>{const e=[],J=n=>Date.now()-n*864e5;ME=S.users.find(u=>u.actif&&u.role==="admin")||S.users.find(u=>u.actif);ME.role="admin";
  S.livreurs.push({id:"lvA",nom:"ANGE",statut:"disponible",zone:"Z"});S.clients.push({id:"clX",nom:"C"});
  const mk=(id)=>{const c={id,numero:id.toUpperCase(),client_id:"clX",statut:"en_cours",adr:{zone:"Adjamé"},priorite:"normale",lignes:[],total:1000,frais:0,date:new Date(J(5)).toISOString(),hist:[]};S.commandes.push(c);
   S.livraisons.push({id:"l"+id,commande_id:id,livreur_id:"lvA",statut:"acceptee",affectee_at:new Date(J(5)).toISOString(),accept_at:new Date(J(5)).toISOString(),montant_attendu:1000,hist:[]});return c};
  const q=new Date(J(3)).toISOString(),v=new Date(J(1)).toISOString(),nbRev=()=>S.fonds.filter(f=>f.type==="reversement").length,n0=nbRev();
  /* 1. versement valide : mémorisé sur la livraison et l'encaissement, aucune écriture de reversement */
  let c=mk("cv1");let m=cenDirectExec(c,{lid:"lvA",quand:q,vers:v,resultat:"livree",montant:1000,mode:"Espèces",recu_par:"Client"});if(m)e.push("saisie : "+m);
  const l=S.livraisons.find(x=>x.commande_id==="cv1"),f=S.fonds.find(x=>x.livraison_id===l.id&&x.type==="encaissement");
  if(l.versement_livreur_le!==v)e.push("date non mémorisée sur la livraison");if(!f||f.verse_le!==v)e.push("date non mémorisée sur l'encaissement");if(nbRev()!==n0)e.push("reversement créé à tort");
  /* 2. versement avant la livraison : refusé, rien enregistré */
  c=mk("cv2");m=cenDirectExec(c,{lid:"lvA",quand:v,vers:q,resultat:"livree",montant:1000,mode:"Espèces",recu_par:"Client"});if(!m)e.push("versement antérieur à la livraison accepté");if(c.statut!=="en_cours")e.push("commande modifiée malgré le refus");
  /* 3. versement dans le futur : refusé */
  c=mk("cv3");m=cenDirectExec(c,{lid:"lvA",quand:q,vers:new Date(Date.now()+5*864e5).toISOString(),resultat:"livree",montant:1000,mode:"Espèces",recu_par:"Client"});if(!m)e.push("versement futur accepté");
  /* 4. sans date : comportement inchangé */
  c=mk("cv4");m=cenDirectExec(c,{lid:"lvA",quand:q,resultat:"livree",montant:1000,mode:"Espèces",recu_par:"Client"});if(m)e.push("saisie sans versement : "+m);if(S.livraisons.find(x=>x.commande_id==="cv4").versement_livreur_le)e.push("date inattendue sans saisie");
  /* 5. champ présent dans la fenêtre */
  view="livraisons";render();cenDirectModal();const ch=document.querySelector("#mf [name=vers]");if(!ch||ch.type!=="date")e.push("champ « Date de versement » absent");
  return e.length?e.join(" | "):true});
 const ok=r===true&&!E.length;console.log(ok?"PASS":"FAIL",r,E[0]||"");await b.close();srv.close();process.exit(ok?0:1)})();
