#!/usr/bin/env python3
"""Startet Android die App neu, wenn im Betrieb Systemschrift, fette Schrift, Sprache (auch von rechts nach links), Dunkelmodus,
Anzeigegröße, Fenstergröße oder Drehung umgestellt werden? Ein Neustart nähme Getipptes mit und schlösse den Tresor.
Gemessen am Ereignisprotokoll des Systems (wm_relaunch…/wm_on_destroy…), nicht am Aussehen. Nur im Wegwerf-Emulator.

  umstellungen-pruefen.py <App.apk> <Gegenprobe.apk>   Gegenprobe = dieselbe App mit der alten, kürzeren configChanges-Liste: dort MUSS bei
                                                       Schrift und Sprache ein Neustart zu sehen sein, sonst misst die Probe nichts.
Rückgabe 0 = kein Neustart, Gegenprobe gefangen."""
import re, subprocess, sys, time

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

def main(app, gegen):
    sh('settings', 'put', 'global', 'hide_error_dialogs', '1'); sh('settings', 'put', 'system', 'accelerometer_rotation', '0')
    print('API', sh('getprop', 'ro.build.version.sdk'), flush=True)
    rot = 0
    for name, n in messen(app).items():
        print(('  ✓ ' if n == 0 else '  ✗ ROT: ') + f'{name}: {n} Neustarts'); rot += n > 0
    alt = messen(gegen)
    for name, _, _, neu in UMSTELLUNGEN:
        if not neu: continue
        print(('  ✓ Gegenprobe gefangen: ' if alt[name] else '  ✗ ROT: Gegenprobe NICHT gefangen: ') + f'{name}: {alt[name]} Neustarts mit der alten Liste'); rot += alt[name] == 0
    print(f'\n— {rot} ROT —', flush=True)
    return 1 if rot else 0

if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2]))
