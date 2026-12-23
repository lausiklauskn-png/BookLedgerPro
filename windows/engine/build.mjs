// windows/engine/build.mjs — übersetzt die Windows-Engine von BookLedgerPro.
// Das gemeinsame Tresor-Paket de.familyprojekt.tresor (Quelle Workflow PDF Pro) wird BYTE-GLEICH aus android/ genommen
// und gegen die Pins in native/tresor-herkunft.json geprüft — nur SafAblage (Android-Speicherzugriff) bleibt draußen,
// unter Windows gilt DateiAblage. Nichts wird umgeschrieben (Unterschied zu Private Brain Pro, dessen Kern angepasst wird).
import {readFile,writeFile,mkdir,rm,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,delimiter} from 'node:path';
const here=fileURLToPath(new URL('.',import.meta.url));
const root=join(here,'../..'),build=join(here,'build');
const sha=b=>createHash('sha256').update(b).digest('hex');
export const TRESOR='android/app/src/main/java/de/familyprojekt/tresor/';
export const NUR_ANDROID=['SafAblage.java'];
await mkdir(join(build,'lib'),{recursive:true});
const deps=JSON.parse(await readFile(join(here,'dependencies.json'),'utf8')).dependencies;
for(const dep of deps){
  const path=join(build,'lib',`${dep.name}-${dep.version}.jar`);
  let bytes=await readFile(path).catch(()=>null);
  if(!bytes||sha(bytes)!==dep.sha256){
    // Maven Central weist Läufer zeitweise minutenlang ab (429/5xx): zuerst der Google-Spiegel (wie android/maven-spiegel.gradle), im Wechsel mit dem
    // Original, bis zu sechs Versuche mit Wartezeit, Status im Protokoll. Beide Quellen müssen den festen Fingerabdruck liefern.
    const quellen=[dep.url.replace('https://repo.maven.apache.org/maven2/','https://maven-central.storage-download.googleapis.com/maven2/'),dep.url];
    let response=null;
    for(let versuch=1;versuch<=6;versuch++){
      response=await fetch(quellen[(versuch-1)%2]).catch(e=>({ok:false,status:'Netz: '+e.message}));
      if(response.ok)break;
      console.log(`Abhängigkeit ${dep.name}: Versuch ${versuch} (${new URL(quellen[(versuch-1)%2]).hostname}) – Antwort ${response.status}`);
      if(versuch<6&&versuch%2===0)await new Promise(r=>setTimeout(r,versuch*15000));
    }
    if(!response.ok)throw Error('Abhängigkeit nicht ladbar: '+dep.name+' (Antwort '+response.status+')');
    bytes=Buffer.from(await response.arrayBuffer());
    if(sha(bytes)!==dep.sha256)throw Error('Abhängigkeit mit falschem Fingerabdruck: '+dep.name);
    await writeFile(path,bytes);
  }
}
const pins=JSON.parse(await readFile(join(root,'native/tresor-herkunft.json'),'utf8')).dateien;
const tresor=[],beleg=[];
for(const name of (await readdir(join(root,TRESOR))).filter(n=>n.endsWith('.java')).sort()){
  const pfad=TRESOR+name,bytes=await readFile(join(root,pfad));
  if(pins[pfad]!==sha(bytes))throw Error('Tresor-Paket weicht vom Pin ab (nie von Hand ändern): '+pfad);
  if(NUR_ANDROID.includes(name))continue;
  if(/^import android\./m.test(bytes.toString('utf8')))throw Error('Android-Bezug im gemeinsamen Paket: '+pfad);
  tresor.push(join(root,pfad));beleg.push({pfad,sha256:sha(bytes),byteGleich:true});
}
const config=JSON.parse(await readFile(join(here,'../src-tauri/tauri.conf.json'),'utf8'));
const gen=join(build,'source');await rm(gen,{recursive:true,force:true});await mkdir(gen,{recursive:true});
await writeFile(join(gen,'DesktopBuild.java'),`package de.familyprojekt.bookledgerpro; final class DesktopBuild { static final String VERSION=${JSON.stringify(config.version)}; }\n`);
const eigene=(await readdir(join(here,'src'))).filter(n=>n.endsWith('.java')).map(n=>join(here,'src',n));
await rm(join(build,'classes'),{recursive:true,force:true});await mkdir(join(build,'classes'),{recursive:true});
const libs=deps.map(d=>join(build,'lib',`${d.name}-${d.version}.jar`)).join(delimiter);
execFileSync('java',['-m','jdk.compiler/com.sun.tools.javac.Main','-source','21','-target','21','-encoding','UTF-8','-Xlint:-options','-cp',libs,'-d',join(build,'classes'),...tresor,join(gen,'DesktopBuild.java'),...eigene],{stdio:'inherit'});
await writeFile(join(build,'shared-source.json'),JSON.stringify({tresor:beleg,abhaengigkeiten:deps},null,2)+'\n');
console.log(`Windows-Engine übersetzt: ${beleg.length} Dateien des Tresor-Pakets byte-gleich, ${eigene.length} eigene.`);
export const classpath=[join(build,'classes'),join(build,'lib','*')].join(delimiter);
