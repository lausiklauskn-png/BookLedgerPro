// Prüft die mit NSIS installierte Windows-App über die Prüf-Schnittstelle des Prüfbaus (messprobe, Port 9223).
// Phase „erste“: Plattform, Version, Zugriffsschutz, Tresorordner anlegen (eigenes Passwort-Fenster), ablegen, lesen,
// Speichern unter …, „Öffnen mit“. Phase „neustart“: gemerkter Schlüssel (echte DPAPI) öffnet von selbst, Inhalt noch da,
// vergessen + von Hand entsperren. Nur im Prüfbau; der Auslieferungsbau hat keine Prüf-Schnittstelle.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {spawn} from 'node:child_process';
const phase=process.argv[2]||'erste',out=resolve(process.argv[3]||'windows-bericht.json');
const report={phase,quelle:process.env.BLP_SOURCE_COMMIT||'',gruen:[],fehler:[]};
const version=JSON.parse(await readFile(new URL('../src-tauri/tauri.conf.json',import.meta.url),'utf8')).version;
const ok=(name,value)=>{assert.ok(value,name);report.gruen.push(name);console.log('PASS '+name);};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const PASSWORT='CI-Tresor-ä-Probe-2026';
let browser,page;
async function verbinden(){for(let i=0;i<120;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9223');return;}catch{await pause(500);}}throw Error('Die installierte App hat die Prüf-Schnittstelle nicht geöffnet');}
const seiten=()=>browser.contexts().flatMap(c=>c.pages());
async function dialog(){
  for(let i=0;i<120;i++){const d=seiten().find(p=>p.url().includes('/windows/dialog/index.html'));if(d){await d.locator('#submit').waitFor({state:'visible'});return d;}await pause(250);}
  throw Error('Passwort-Fenster öffnete sich nicht');
}
const call=(plugin,method,args={})=>page.evaluate(async({plugin,method,args})=>{try{return await Capacitor.Plugins[plugin][method](args);}catch(e){return {fehler:e.code||String(e)};}},{plugin,method,args});
async function mitDialog(ausloesen,ausfuellen){
  await page.evaluate(ausloesen);
  const d=await dialog();await ausfuellen(d);
  await page.waitForFunction(()=>window.__probe,null,{timeout:120000});
  return page.evaluate(()=>{const r=window.__probe;window.__probe=null;return r;});
}
try{
  await verbinden();
  for(let i=0;i<120&&!page;i++){page=seiten().find(p=>/^https:\/\/tauri\.localhost\/(index\.html)?$/.test(p.url()));if(!page)await pause(250);}
  assert.ok(page,'Hauptfenster gefunden');
  page.on('pageerror',e=>report.fehler.push(String(e.stack||e.message).slice(0,800)));
  await page.waitForFunction(()=>window.BLPNative&&window.Capacitor,null,{timeout:90000});
  ok('Hülle meldet Windows',await page.evaluate(()=>BLPNative.plattform==='windows'&&document.documentElement.dataset.nativ==='windows'));
  ok('Version aus der App = tauri.conf.json',(await page.evaluate(()=>BLPNative.version()))===version);
  ok('Aufruf ohne Sitzungsschlüssel wird verweigert',await page.evaluate(async()=>{try{await __TAURI_INTERNALS__.invoke('blp_call',{plugin:'BlpFiles',method:'appInfo',options:{}});return false;}catch(e){return String(e).includes('NOT_ALLOWED');}}));
  ok('Methode außerhalb der Verträge wird verweigert',(await call('BlpTresor','loeschen')).fehler==='NOT_ALLOWED');
  ok('Tresorordner-Brücke vorhanden',await page.evaluate(()=>!!BLPNative.tresor&&typeof BLPNative.tresor.ablegen==='function'));
  ok('Spracherkennung antwortet (ob ein Mikrofon da ist, hängt vom Rechner ab)',typeof (await call('BlpSpeech','verfuegbar')).verfuegbar==='boolean');
  ok('Schließen-Frage ist eingehängt',await page.evaluate(()=>typeof window.__blpSchliessen==='function'));
  if(phase==='erste'){
    let z=await call('BlpTresor','zustand');ok('ohne Ordner: nichts gewählt',z.gewaehlt===false);
    z=await call('BlpTresor','ordnerWaehlen');ok('Ordner gewählt (Prüfordner) mit ganzem Pfad',z.gewaehlt===true&&z.pfad===process.env.BLP_WINDOWS_TEST_FOLDER);
    const angelegt=await mitDialog(()=>{window.__probe=null;BLPNative.tresor.anlegen(true).then(v=>window.__probe=v,e=>window.__probe={fehler:e.code});},async d=>{
      ok('Passwort-Fenster fragt zweimal und mit Hinweis',await d.locator('#repeat').isVisible()&&await d.locator('#notice').isVisible());
      await d.locator('#password').fill(PASSWORT);await d.locator('#repeat').fill(PASSWORT);await d.locator('#notice').check();await d.locator('#submit').click();
    });
    ok('Tresorordner angelegt, offen, gemerkt',angelegt.vorhanden&&angelegt.offen&&angelegt.gemerkt);
    const kopf=await readFile(resolve(process.env.BLP_WINDOWS_TEST_FOLDER,'tresorordner.json'),'utf8');
    ok('Kopf liegt im Ordner und enthält kein Passwort',kopf.includes('familyprojekt-tresorordner')&&!kopf.includes(PASSWORT));
    const e=await page.evaluate(async()=>{const b=new Blob([new Uint8Array(500000).map((_,i)=>i%251)],{type:'application/pdf'});return BLPNative.tresor.ablegen('bookledgerpro','Belege',b,'Windows-Probe.pdf','Probe',Date.now());});
    ok('Datei in Stücken ins eigene Fach gelegt',e&&e.groesse===500000);
    const gleich=await page.evaluate(async(id)=>{const f=await BLPNative.tresor.lesen('bookledgerpro',id);const u=new Uint8Array(await f.arrayBuffer());return u.length===500000&&u.every((v,i)=>v===i%251);},e.id);
    ok('zurückgelesen Byte für Byte gleich',gleich);
    ok('fremdes Fach bleibt gesperrt',(await call('BlpTresor','ablegenBeginnen',{fach:'private-brain',name:'x',datum:1})).fehler==='TRESOR_FACH_FREMD');
    await page.evaluate(()=>{const u=URL.createObjectURL(new Blob(['{"probe":1}'],{type:'application/json'}));return BLPNative.speichern(u,'BLP-Probe.json');});
    ok('Speichern unter … schreibt die Datei',(await readFile(resolve(process.env.BLP_WINDOWS_TEST_SAVE_FOLDER,'BLP-Probe.json'),'utf8'))==='{"probe":1}');
    const beleg=resolve(process.env.RUNNER_TEMP||'.','Beleg-Öffnen-mit.pdf');await writeFile(beleg,'%PDF-1.4\n%Probe\n');
    const zweiter=spawn(process.env.BLP_WINDOWS_TEST_EXE,[beleg],{windowsHide:true,stdio:'ignore'});
    assert.equal(await new Promise((r,j)=>{zweiter.once('error',j);zweiter.once('exit',r);}),0);
    let angekommen=false;
    for(let i=0;i<80&&!angekommen;i++){
      const p=await call('BlpIncoming','pending'),h=await call('BlpIncoming','history');
      angekommen=[...(p.files||[]),...((h.receipts||[]).flatMap(r=>r.files||[]))].some(f=>f.name==='Beleg-Öffnen-mit.pdf');
      if(!angekommen)await pause(250);
    }
    ok('„Öffnen mit“ (zweiter Programmstart) liefert die Datei an die laufende App',angekommen);
    ok('„In Dateien öffnen“ zeigt den Tresorordner',!(await call('BlpTresor','ordnerOeffnen',{welcher:'tresor'})).fehler);
    ok('andere Pro-App fehlt hier → klare Meldung',(await call('BlpTresor','appOeffnen',{app:'workflow-pdf-pro'})).fehler==='APP_FEHLT');
  }else{
    let z=await call('BlpTresor','zustand');
    ok('nach Neustart öffnet der gemerkte Schlüssel (DPAPI dieses Benutzers)',z.offen===true);
    const v=await call('BlpTresor','verzeichnis',{fach:'bookledgerpro'});
    ok('Inhalt aus dem ersten Start ist da',(v.eintraege||[]).some(e=>e.name==='Windows-Probe.pdf'));
    z=await call('BlpTresor','sperren',{vergessen:true});ok('sperren und vergessen',z.offen===false&&z.gemerkt===false);
    // Falsches Passwort: das Fenster schließt und kommt mit dem Grund wieder (26.12.2026); Abbrechen beendet, das richtige öffnet.
    const zweites=async d=>{
      const zu=d.waitForEvent('close');await d.locator('#password').fill('falsches-Passwort-123');await d.locator('#submit').click();await zu;
      const neu=await dialog();await neu.locator('#help').filter({hasText:'passt nicht zu diesem Tresor'}).waitFor({state:'visible'});return neu;
    };
    const falsch=await mitDialog(()=>{window.__probe=null;BLPNative.tresor.entsperren(false).then(v=>window.__probe=v,e=>window.__probe={fehler:e.code||'x'});},async d=>{
      ok('Entsperren fragt nur einmal',!await d.locator('#repeat').isVisible());
      await (await zweites(d)).locator('#cancel').click();
    });
    ok('falsches Passwort: neues Fenster mit Grund, Abbrechen öffnet nicht',falsch.abgebrochen===true&&(await call('BlpTresor','zustand')).offen===false);
    const richtig=await mitDialog(()=>{window.__probe=null;BLPNative.tresor.entsperren(false).then(v=>window.__probe=v,e=>window.__probe={fehler:e.code||'x'});},async d=>{
      const neu=await zweites(d);await neu.locator('#password').fill(PASSWORT);await neu.locator('#submit').click();
    });
    ok('erst falsches, dann richtiges Passwort öffnet',richtig.offen===true);
    const abbruch=await mitDialog(()=>{window.__probe=null;BLPNative.tresor.passwortAendern().then(v=>window.__probe=v,e=>window.__probe={fehler:e.code||'x'});},async d=>{await d.locator('#cancel').click();});
    ok('Abbrechen im Passwort-Fenster ändert nichts',abbruch.abgebrochen===true);
  }
  // 22.12.2026: in der Windows-App darf kein Service Worker laufen, sonst fehlt nach einem Start oft die Hülle (windows/bridge/ohne-worker.js).
  await pause(3000);
  ok('kein Service Worker in der App',await page.evaluate(async()=>!navigator.serviceWorker.controller&&(await navigator.serviceWorker.getRegistrations()).length===0));
  ok('alle Dateien der Hülle kamen aus dem Programm',await page.evaluate(()=>{const l=performance.getEntriesByType('resource').filter(e=>e.name.includes('/native/'));return l.length>5&&l.every(e=>e.responseStatus===200&&e.workerStart===0);}));
  // „Genau“ ist unter Windows ab Werk an. Ohne Service Worker bekamen seine Rechenfäden ihre Datei nicht, jede Seite wartete zwei Minuten (22.12.2026).
  if(phase==='erste'){
    const g=await page.evaluate(async()=>{
      const abs=u=>new URL(u,location.href).href;
      if(!window.Tesseract)await new Promise((j,n)=>{const s=document.createElement('script');s.src='vendor/tesseract/tesseract.min.js';s.onload=j;s.onerror=()=>n(Error('Tesseract lädt nicht'));document.head.append(s);});
      const w=await Tesseract.createWorker('deu',1,{workerPath:abs('vendor/tesseract/worker.min.js'),corePath:abs('vendor/tesseract/'),langPath:abs('vendor/tesseract/lang'),gzip:false,cacheMethod:'none'});
      const c=document.createElement('canvas');c.width=1200;c.height=700;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1200,700);x.fillStyle='#111';x.font='34px sans-serif';
      for(let i=0;i<6;i++)x.fillText('Zeile '+(i+1)+' Erfundene Unterlage Betrag '+(100+i)+' Euro',80,90+i*90);
      const t=performance.now(),e=await w.recognize(c,{},{blocks:true,text:true});const ms=Math.round(performance.now()-t);await w.terminate();
      const l=WFPLesekern.stand.letzte||{};return{ms,vorgabe:WFPLesekern.vorgabe,leser:l.leser,ersatz:l.ersatz||null,faeden:WFPPaddleLeser.letzte()?.threads||0,text:e.data.text.slice(0,60)};
    });
    console.log('Texterkennung: '+JSON.stringify(g));
    ok('„Genau“ ab Werk liest in der installierten App selbst, mit mehreren Fäden und ohne Wartezeit',g.vorgabe==='genau'&&g.leser==='paddle'&&!g.ersatz&&g.faeden>1&&g.ms<60000&&/Zeile 1/.test(g.text));
  }
  ok('keine Skriptfehler in der Seite',report.fehler.length===0);
}catch(error){report.fehler.push(String(error.stack||error.message));process.exitCode=1;console.error(error);
  // Befund für das Lauf-Protokoll (das Anhang-Paket ist nicht überall abrufbar): welche Seiten offen sind und was die Hauptseite zeigt.
  try{
    console.error('Seiten: '+JSON.stringify(seiten().map(p=>p.url())));
    if(page){const befund=await Promise.race([page.evaluate(()=>({url:location.href,bereit:document.readyState,nativ:typeof window.BLPNative,cap:typeof window.Capacitor,
      worker:!!(navigator.serviceWorker&&navigator.serviceWorker.controller),huelle:performance.getEntriesByType('resource').filter(e=>e.name.includes('/native/')).map(e=>e.name.split('/').pop().split('?')[0]+' '+e.responseStatus),nichtOk:performance.getEntriesByType('resource').filter(e=>e.responseStatus>=400).length,
      text:(document.body?document.body.innerText:'').slice(0,400)})),pause(5000).then(()=>'Seite antwortet nicht (Dialog offen oder Skript hängt)')]);
      console.error('Hauptseite: '+JSON.stringify(befund));}
  }catch(e){console.error('Befund nicht lesbar: '+e.message);}
}
finally{
  await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+'\n');
  if(browser)await browser.close().catch(()=>{});
}
