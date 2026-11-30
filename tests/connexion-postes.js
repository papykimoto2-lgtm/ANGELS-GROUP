/* Connexion des utilisateurs : tolérance aux espaces, message clair sans WebCrypto, poste non relié au serveur, identifiant des vendeurs.
   Partie 1 (moteur, sans navigateur) : auth-engine.js chargé dans un contexte isolé.
   Partie 2 (navigateur) : écrans de connexion Distributions, Transport, Agro et identifiant vendeur de Distributions.
   Usage : PLAYWRIGHT=/chemin/playwright [CHROMIUM=/chemin/chromium] node tests/connexion-postes.js */
const {chromium}=require(process.env.PLAYWRIGHT||"playwright");
const http=require("http"),fs=require("fs"),path=require("path"),vm=require("vm"),nodeCrypto=require("crypto");const root=path.resolve(__dirname,"..");
const types={".html":"text/html; charset=utf-8",".js":"application/javascript",".png":"image/png",".webmanifest":"application/manifest+json"};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end("404")}r.writeHead(200,{"content-type":types[path.extname(f)]||"application/octet-stream"});r.end(fs.readFileSync(f))});
let ok=0,ko=0;const chk=(id,label,o,info)=>{console.log(o===true?"PASS":"FAIL",id,label,o===true?"":"-> "+(info||o));o===true?ok++:ko++};
const MDP="Demo@Angels2026",SRC=fs.readFileSync(path.join(root,"auth-engine.js"),"utf8");

/* ---------- Partie 1 : moteur ---------- */
function moteur(opts){
 opts=opts||{};const store=Object.assign({},opts.store||{});
 const ls=opts.stockageCasse?{getItem(){throw new Error("stockage illisible")}}:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
 const cr=opts.sansWebCrypto?{getRandomValues:a=>nodeCrypto.getRandomValues(a)}:nodeCrypto.webcrypto;
 const sb={TextEncoder,btoa,atob,crypto:cr,localStorage:ls,location:{search:""},console,Date,Math,JSON,String,Array,Object,Uint8Array,RegExp,Error,Promise,parseInt,setTimeout,ANGELS_PASSERELLE:opts.passerelle};
 vm.createContext(sb);vm.runInContext(SRC,sb);return sb.ANGELS_AUTH;
}
(async()=>{
 const A=moteur(),mdp="Abcdef1234!xy",rec=await A.creer(mdp),u={id:"u1",nom:"Awa Test",actif:true,pwd:rec};
 const exact=await A.connecter(u,mdp),espaces=await A.connecter(u,"  "+mdp+" "),sautLigne=await A.connecter(u,mdp+"\n"),faux=await A.connecter(u,mdp+"x"),interne=await A.connecter(u,"Abcdef 1234!xy"),vide=await A.connecter(u,"   ");
 chk("CP-1","mot de passe exact accepté ; avec espaces ou saut de ligne autour (copie depuis WhatsApp) accepté aussi",exact.ok&&espaces.ok&&sautLigne.ok&&!exact.legacy&&!espaces.legacy,JSON.stringify([exact,espaces,sautLigne]));
 chk("CP-2","mauvais mot de passe, espace à l'intérieur, champ vide : toujours refusés",!faux.ok&&!interne.ok&&!vide.ok,JSON.stringify([faux,interne,vide]));
 const pwdEsp="Zz9!trailing ",recE=await A.creer(pwdEsp),uE={id:"u2",nom:"Esp",actif:true,pwd:recE},exE=await A.connecter(uE,pwdEsp);
 chk("CP-3","un mot de passe qui se termine réellement par une espace reste accepté tel quel (pas de régression)",exE.ok===true,JSON.stringify(exE));
 const pin=A.legacy("u3","4821"),uP={id:"u3",nom:"Ancien",actif:true,h:pin},p1=await A.connecter(uP,"4821"),p2=await A.connecter(uP," 4821 "),p3=await A.connecter(uP,"4822");
 chk("CP-4","ancien PIN : accepté une dernière fois (legacy), avec espaces aussi ; faux PIN refusé",p1.ok&&p1.legacy&&p2.ok&&p2.legacy&&!p3.ok,JSON.stringify([p1,p2,p3]));
 const S=moteur({sansWebCrypto:true});let err=null,r=null;try{r=await S.connecter(u,mdp)}catch(e){err=e.message}
 chk("CP-5","appareil sans WebCrypto : message clair (https, navigateur à jour) au lieu de « mot de passe incorrect »",/https/.test(err||"")&&r===null,String(err)+JSON.stringify(r));
 let pinSans=null;try{pinSans=await S.connecter(uP,"4821")}catch(e){pinSans=e.message}
 chk("CP-6","sans WebCrypto, un compte à ancien PIN (pas de hachage) se connecte quand même",pinSans&&pinSans.ok===true,JSON.stringify(pinSans));
 const url="https://exemple.supabase.co";
 const nonRelie=moteur({passerelle:{url}}),relie=moteur({passerelle:{url},store:{angels_sync:JSON.stringify({actif:true,cle:"k"})}}),sansCle=moteur({passerelle:{url},store:{angels_sync:JSON.stringify({actif:true,cle:""})}}),inactif=moteur({passerelle:{url},store:{angels_sync:JSON.stringify({actif:false,cle:"k"})}}),horsLigne=moteur({passerelle:{url},store:{angels_sync:JSON.stringify({actif:true,cle:"k"}),angels_supabase:JSON.stringify({off:true})}}),urlPropre=moteur({store:{angels_sync:JSON.stringify({actif:true,cle:"k"}),angels_supabase:JSON.stringify({url})}}),http_=moteur({store:{angels_sync:JSON.stringify({actif:true,cle:"k"}),angels_supabase:JSON.stringify({url:"http://exemple.local"})}});
 chk("CP-7","poste relié (synchronisation active, clé saisie, adresse https) : aucun avertissement",relie.posteRelie()===true&&relie.avisPosteNonRelie()===""&&urlPropre.posteRelie()===true,"");
 const casse=moteur({stockageCasse:true});
 chk("CP-8","poste non relié (rien de réglé, synchronisation inactive, clé vide, projet désactivé, adresse http, stockage illisible) : avertissement affiché",[nonRelie,sansCle,inactif,horsLigne,http_,casse].every(x=>x.posteRelie()===false&&/pas encore relié au serveur/.test(x.avisPosteNonRelie())),"");
 const demo=moteur({store:{angels_demo:"1"}}),demoLocale=moteur({store:{angels_demo_local:"true"}});
 chk("CP-9","démonstration ou démonstration locale : pas d'avertissement (rien à relier)",demo.avisPosteNonRelie()===""&&demoLocale.avisPosteNonRelie()==="","");

 /* ---------- Partie 2 : navigateur ---------- */
 await new Promise(o=>srv.listen(0,"127.0.0.1",o));const base="http://127.0.0.1:"+srv.address().port;
 const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),errs=[];
 const ouvrir=async(ctx,url)=>{const p=await ctx.newPage();p.on("pageerror",e=>errs.push(url+" : "+e.message));p.on("dialog",d=>d.accept());await p.route(/\/functions\/v1\//,x=>x.abort());await p.goto(base+"/"+url);await p.waitForTimeout(900);return p};
 /* production : installation neuve, aucun réglage de synchronisation */
 const prod=await b.newContext({viewport:{width:1300,height:1000}}),av={};
 for(const f of ["distribution","transport","agro"]){const p=await ouvrir(prod,f+".html");av[f]=await p.evaluate(()=>({avis:/pas encore relié au serveur/.test(document.body.innerText),liste:[...document.querySelectorAll("#lf select[name=u] option")].map(o=>o.textContent.trim())}));await p.close()}
 chk("CP-10","poste neuf (aucun réglage) : Distributions, Transport et Agro affichent l'avertissement sur l'écran de connexion",["distribution","transport","agro"].every(f=>av[f].avis),JSON.stringify(av));
 chk("CP-11","l'écran de connexion de ce poste ne propose que l'administrateur par défaut (cas de la photo) — l'avertissement explique pourquoi",["distribution","transport","agro"].every(f=>av[f].liste.length===1&&/KESSIE/i.test(av[f].liste[0])),JSON.stringify(av));
 await prod.close();
 /* démonstration : pas d'avertissement ; mot de passe avec espace final accepté sur l'écran réel */
 const dem=await b.newContext({viewport:{width:1300,height:1000}}),D=await ouvrir(dem,"distribution.html?demo=1");
 const dr=await D.evaluate(async mdp=>{const avis=/pas encore relié au serveur/.test(document.body.innerText),ad=S.users.find(u=>u.role==="admin"&&u.actif);
  const go=async pin=>{ME=null;view="dashboard";render();const f=document.getElementById("lf");f.u.value=ad.id;(f.pin||f.p).value=pin;f.requestSubmit();await new Promise(r=>setTimeout(r,1200));return !!ME};
  const sansEspace=await go(mdp);ME=null;sessionStorage.removeItem("angels_me");const avecEspace=await go(" "+mdp+" ");ME=null;const faux=await go(mdp+"x");
  return{avis,sansEspace,avecEspace,faux}},MDP);
 chk("CP-12","Distributions (démonstration) : pas d'avertissement ; mot de passe avec espace au début et à la fin accepté sur l'écran réel ; mauvais mot de passe refusé",dr.avis===false&&dr.sansEspace===true&&dr.avecEspace===true&&dr.faux===false,JSON.stringify(dr));
 /* identifiant d'un vendeur partenaire */
 const vi=await D.evaluate(()=>({
  local:vendIdentBase({tel:"0700000000",nom:"Awa Diop"}),
  indicatif:vendIdentBase({tel:"+225 07 00 00 00 00",nom:"Awa Diop"}),
  indicatif00:vendIdentBase({tel:"00225 05 00 00 00 00",nom:"Awa Diop"}),
  treizeChiffres:vendIdentBase({tel:"0500000000123",nom:"Awa Diop"}),
  huitChiffres:vendIdentBase({tel:"12345678",nom:"Awa Diop"}),
  sansTel:vendIdentBase({tel:"",nom:"Awa Diop"}),
  accents:vendIdentBase({tel:"",nom:"Éléonore N'Guessan"})}));
 chk("CP-13","identifiant vendeur : numéro à 10 chiffres (avec ou sans +225 / 00225) accepté tel quel",vi.local==="0700000000"&&vi.indicatif==="0700000000"&&vi.indicatif00==="0500000000",JSON.stringify(vi));
 chk("CP-14","identifiant vendeur : numéro de mauvaise longueur (13 ou 8 chiffres) jamais utilisé — l'identifiant vient du nom (sans accents, points)",vi.treizeChiffres==="awa.diop"&&vi.huitChiffres==="awa.diop"&&vi.sansTel==="awa.diop"&&vi.accents==="eleonore.n.guessan",JSON.stringify(vi));
 await dem.close();
 chk("CP-15","aucune erreur de script sur les écrans testés",errs.length===0,errs.join(" | "));
 await b.close();srv.close();console.log(`\n${ok} réussis, ${ko} échoués`);process.exit(ko?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
