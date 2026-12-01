/* Bordereau de commandes : nom du fournisseur (vendeur partenaire) sur chaque ligne + tableau de synthèse par fournisseur.
   Usage : NODE_OPTIONS="--require ./tests/demo-hook.js" node tests/bordereau-fournisseur.js */
const {chromium}=require(process.env.PLAYWRIGHT||"playwright");
const http=require("http"),fs=require("fs"),path=require("path");const root=path.resolve(__dirname,"..");
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{"content-type":f.endsWith(".html")?"text/html; charset=utf-8":"application/javascript"});fs.createReadStream(f).pipe(r)});
(async()=>{
 await new Promise(ok=>srv.listen(0,"127.0.0.1",ok));const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});const ctx=await b.newContext({viewport:{width:1100,height:900}}),errs=[];let ok=0,ko=0;
 const chk=(id,label,o,info)=>{console.log(o===true?"PASS":"FAIL",id,label,o===true?"":"-> "+(info||o));o===true?ok++:ko++};
 const D=await ctx.newPage();D.on("pageerror",e=>errs.push(e.message));await D.goto(base+"/distribution.html");await D.waitForTimeout(700);
 const r=await D.evaluate(()=>{ME=S.users.find(u=>u.role==="admin");S.vendeurs=[{id:"vA",nom:"Boutique Alpha"},{id:"vB",nom:"Maison Bravo"}];
  const mk=(id,vid,total,frais)=>({id,numero:id.toUpperCase(),statut:"prete",total,date:new Date().toISOString(),client_id:S.clients[0].id,vendeur_id:vid,adr:{zone:"Abobo"},lignes:[],frais,montant_produits:total-frais,hist:[],type_colis:"",priorite:"normale"});
  S.commandes=[mk("c1","vA",10000,1000),mk("c2","vA",6000,1000),mk("c3","vB",8000,1000),mk("c4","",5000,500)];S.fonds=[];
  ui.cp="0";ui.fs="";ui.q="";ui.cdu=ui.cau="";const H=bordHtml().html,sy=H.split("Tableau de synthèse par fournisseur")[1]||"";
  const ligne=n=>{const m=sy.match(new RegExp("<tr><td><b>"+n+"</b>.*?</tr>"));return m?m[0].replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim():""};
  return{titre:/Tableau de synthèse par fournisseur/.test(H),colonne:/<th[^>]*>Fournisseur<\/th>/.test(H),lignes:["Boutique Alpha","Maison Bravo"].every(n=>H.split(n).length-1>=2),alpha:ligne("Boutique Alpha"),bravo:ligne("Maison Bravo"),propre:/ANGEL(?:'|&#39;|&#x27;)S<\/b> <span class="sm">\(vente propre\)/.test(sy),total:/TOTAL<\/td><td class="n">4<\/td>/.test(sy),csv:true}});
 chk("BF-1","colonne « Fournisseur » et tableau de synthèse présents",r.titre&&r.colonne,JSON.stringify(r));
 chk("BF-2","nom du fournisseur sur les lignes ET dans la synthèse",r.lignes,JSON.stringify(r));
 chk("BF-3","synthèse : Alpha = 2 commandes, 16 000 F ; Bravo = 1 commande, 8 000 F",/\b2\b.*16\s?000/.test(r.alpha)&&/\b1\b.*8\s?000/.test(r.bravo),JSON.stringify(r));
 chk("BF-4","vente propre ANGEL'S identifiée ; total = 4 commandes",r.propre&&r.total,JSON.stringify(r));
 chk("BF-5","aucune erreur JS",errs.length===0,errs.join("|"));
 console.log("RÉSULTAT :",ok,"réussis,",ko,"échecs");await b.close();srv.close();process.exit(ko?1:0)})();
