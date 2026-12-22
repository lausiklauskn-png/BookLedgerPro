#!/usr/bin/env python3
"""Startet Android die App neu, wenn im Betrieb Systemschrift, fette Schrift, Sprache (auch von rechts nach links), Dunkelmodus,
Anzeigegröße, Fenstergröße oder Drehung umgestellt werden? Ein Neustart nähme Getipptes mit und schlösse den Tresor.
Gemessen am Ereignisprotokoll des Systems (wm_relaunch…/wm_on_destroy…), nicht am Aussehen. Nur im Wegwerf-Emulator.

  umstellungen-pruefen.py <App.apk> <Gegenprobe.apk>   Gegenprobe = dieselbe App mit der alten, kürzeren configChanges-Liste: dort MUSS bei
                                                       Schrift und Sprache ein Neustart zu sehen sein, sonst misst die Probe nichts.
Danach die Ränder des Systems (22.12.2026): Drei-Tasten-Leiste hoch und quer – das Startbild ans Ende gerollt, kein tippbares Teil der App
liegt unter Tasten oder Statuszeile (Lage aus uiautomator, Leisten aus dumpsys window); Bilder nach raender/.
Rückgabe 0 = kein Neustart, Gegenprobe gefangen, nichts unter den Leisten."""
import os, re, subprocess, sys, time
from fenster import fenster_lesen

PAKET = 'de.familyprojekt.bookledgerpro.debug'          # Debug-Bau (applicationIdSuffix); die Klasse heißt ohne Endung
START = PAKET + '/de.familyprojekt.bookledgerpro.MainActivity'

def adb(*a):
    r = subprocess.run(['adb', *map(str, a)], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=90)
    if r.returncode: raise RuntimeError('ADB ' + ' '.join(map(str, a)) + ': ' + r.stdout[-800:])
    return r.stdout.strip()
sh = lambda *a: adb('shell', *a)

UMSTELLUNGEN = [
    ('Systemschrift größer', ['settings', 'put', 'system', 'font_scale', '1.3'], ['settings', 'put', 'system', 'font_scale', '1.0'], True),
    ('fette Schrift', ['settings', 'put', 'secure', 'font_weight_adjustment', '300'], ['settings', 'put', 'secure', 'font_weight_adjustment', '0'], True),
    ('Sprache Arabisch (rechts nach links)', ['cmd', 'locale', 'set-app-locales', PAKET, '--user', '0', '--locales', 'ar-EG'], ['cmd', 'locale', 'set-app-locales', PAKET, '--user', '0', '--locales', 'de-DE'], True),
    ('Dunkelmodus', ['cmd', 'uimode', 'night', 'yes'], ['cmd', 'uimode', 'night', 'no'], False),
    ('Anzeigegröße', ['wm', 'density', '320'], ['wm', 'density', 'reset'], False),
    ('Fenstergröße', ['wm', 'size', '800x1280'], ['wm', 'size', 'reset'], False),
    ('Drehung', ['settings', 'put', 'system', 'user_rotation', '1'], ['settings', 'put', 'system', 'user_rotation', '0'], False),
]

def ereignisse():
    return [z for z in adb('logcat', '-b', 'events', '-d').splitlines() if re.search(r'wm_(relaunch\w*|on_destroy_called|destroy_activity)', z) and 'bookledgerpro' in z.lower()]

def messen(apk):
    if 'package:' + PAKET in sh('pm', 'list', 'packages', PAKET).splitlines(): adb('uninstall', PAKET)
    adb('install', apk)
    if 'Status: ok' not in sh('am', 'start', '-W', '-n', START): raise RuntimeError('App startet nicht')
    time.sleep(12)
    pid = sh('pidof', PAKET); aus = {}
    for name, hin, zurueck, _ in UMSTELLUNGEN:
        adb('logcat', '-b', 'events', '-c')
        sh(*hin); time.sleep(4); sh(*zurueck); time.sleep(4)
        aus[name] = len(ereignisse())
        if sh('pidof', PAKET) != pid: raise RuntimeError('App-Prozess gewechselt bei: ' + name)
        if PAKET not in sh('dumpsys', 'activity', 'activities').split('mCurrentFocus')[0]: raise RuntimeError('App nicht mehr da bei: ' + name)
    return aus

def leisten():
    """Sichtbare Status- und Tastenleiste als Rechtecke (links, oben, rechts, unten)."""
    aus = {}
    for z in sh('dumpsys', 'window').splitlines():
        m = re.search(r'type=(statusBars|navigationBars) frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\] visible=true', z)
        if m: aus[m[1]] = tuple(map(int, m.groups()[1:]))
    return aus

def app_teile(versuche=6, pause=4):
    """Knoten und tippbare Teile der App, dazu die Nummer des Abrufs. Die WebView baut ihren Bedienungshilfen-Baum erst auf, wenn ihn jemand abfragt: der erste
    Abruf nach dem Start ist leer (Lauf 51078675499). Bleibt er leer, steht im Protokoll, was uiautomator stattdessen sah und welches Fenster vorn ist
    (Job 157977215732: sechs vollständige Abrufe ohne ein Teil der App, gleich danach quer alles da; die Ursache war nicht zu erkennen).
    Sagt Android, die App ist vorn, und uiautomator sieht ab dem dritten Abruf trotzdem nur Fremdes, wird das Fenster einmal je Abruf neu nach vorn geholt.
    Ist ein anderes Fenster vorn, geschieht das nicht: dann bleibt die Messung rot."""
    for versuch in range(1, versuche + 1):
        xml = fenster_lesen()
        knoten = [(k, tuple(map(int, re.search(r'bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"', k).groups())))
                  for k in re.findall(r'<node [^>]*>', xml) if f'package="{PAKET}"' in k]
        teile = [(k, r) for k, r in knoten if 'clickable="true"' in k and 'WebView' not in k and r[2] - r[0] > 4 and r[3] - r[1] > 4]
        if teile: break
        vorn = (re.search(r'mCurrentFocus=(\S.*)', sh('dumpsys', 'window')) or [None, 'unbekannt'])[1]
        print(f'  Abruf {versuch} ohne tippbare Teile der App: gesehen {sorted(set(re.findall(r"package=.([^ ]*?). ", xml))) or "nichts"}, vorn {vorn}', flush=True)
        if versuch >= 3 and not knoten and PAKET + '/' in vorn: sh('am', 'start', '-n', START)
        time.sleep(pause)
    return knoten, teile, versuch

def raender():
    """Tippbares der App, das in einer Leiste liegt. Hoch und quer mit Drei-Tasten-Leiste."""
    os.makedirs('raender', exist_ok=True); rot = 0
    sh('cmd', 'overlay', 'enable-exclusive', '--category', 'com.android.internal.systemui.navbar.threebutton'); time.sleep(4)
    for name, drehung in (('hoch', 0), ('quer', 1)):
        # uiautomator schaltet nach seinem Abruf die automatische Drehung wieder ein: vor jeder Lage abschalten und nachsehen, ob gedreht ist
        # (Lauf 157726934341: „quer“ war in Wahrheit hochkant).
        for _ in range(6):
            sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); sh('settings', 'put', 'system', 'user_rotation', drehung); time.sleep(5)
            b, h = map(int, re.search(r'cur=(\d+)x(\d+)', sh('dumpsys', 'window', 'displays')).groups())
            if (b > h) == bool(drehung): break
        for _ in range(16): sh('input', 'swipe', b // 2, h * 7 // 10, b // 2, h * 2 // 10, 120)
        time.sleep(3)
        with open(f'raender/{name}.png', 'wb') as f: f.write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], stdout=subprocess.PIPE, timeout=60, check=True).stdout)
        knoten, teile, versuch = app_teile()
        seiten = [r for k, r in knoten if 'class="android.webkit.WebView"' in k]; l = leisten()
        unter = lambda r, n: r[0] < n[2] - 2 and r[2] > n[0] + 2 and r[1] < n[3] - 2 and r[3] > n[1] + 2
        schlecht = [re.search(r'text="([^"]*)"', k)[1][:30] + f' {r}' for k, r in teile for n in l.values() if unter(r, n)]
        # Der erste Knoten ist die WebView selbst (äußerster, Lage der Ansicht am Schirm). Weitere Knoten derselben Klasse sind die Dokumente darin
        # (auch Rahmen); deren Rechteck ist der Inhalt, nicht die Ansicht (Lauf 157737663612: Ansicht frei, trotzdem rot). Ausgegeben werden alle.
        seite_frei = bool(seiten) and not any(unter(seiten[0], n) for n in l.values())   # Capacitor rückt die ganze Seite aus den Leisten
        gut = (b > h) == bool(drehung) and bool(teile) and len(l) == 2 and seite_frei and not schlecht
        print(('  ✓ ' if gut else '  ✗ ROT: ') + f'Ränder {name}: {b}x{h}, Leisten {l}, Seite {seiten[:1]} (Dokumente {seiten[1:]}), {len(teile)} tippbare Teile (Abruf {versuch}), tiefstes bis {max((r[3] for _, r in teile), default=None)}, unter den Leisten: {schlecht or "nichts"}', flush=True); rot += not gut
    sh('settings', 'put', 'system', 'user_rotation', 0); time.sleep(3)
    return rot

def main(app, gegen):
    sh('settings', 'put', 'global', 'hide_error_dialogs', '1'); sh('settings', 'put', 'system', 'accelerometer_rotation', '0')
    print('API', sh('getprop', 'ro.build.version.sdk'), '· WebView', (re.search(r'Current WebView package[^:]*: \(([^)]*)\)', sh('dumpsys', 'webviewupdate')) or [None, '?'])[1], flush=True)
    rot = 0
    for name, n in messen(app).items():
        print(('  ✓ ' if n == 0 else '  ✗ ROT: ') + f'{name}: {n} Neustarts'); rot += n > 0
    rot += raender()
    alt = messen(gegen)
    for name, _, _, neu in UMSTELLUNGEN:
        if not neu: continue
        print(('  ✓ Gegenprobe gefangen: ' if alt[name] else '  ✗ ROT: Gegenprobe NICHT gefangen: ') + f'{name}: {alt[name]} Neustarts mit der alten Liste'); rot += alt[name] == 0
    print(f'\n— {rot} ROT —', flush=True)
    return 1 if rot else 0

if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
