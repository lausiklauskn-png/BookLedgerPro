"""Fensterinhalt aus dem Emulator, gemeinsam für umstellungen-pruefen.py und verify-signed-install.py."""
import subprocess

def fenster_lesen(datei='/sdcard/fenster.xml', *optionen):
    """Fensterinhalt als XML-Text, '' wenn der Abruf nichts Vollständiges geliefert hat. uiautomator kann nach getaner Arbeit mit einem Fehlercode enden
    („UI hierchary dumped to …“, Job 157902186535). Entscheidend ist darum die Datei: vorher gelöscht, also frisch, und bis zum Schluss geschrieben."""
    weg = subprocess.run(['adb', 'shell', 'rm', '-f', datei], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=90)
    if weg.returncode: raise RuntimeError('ADB rm: ' + weg.stdout[-800:])   # sonst gälte eine alte Datei als frisch
    d = subprocess.run(['adb', 'shell', 'uiautomator', 'dump', *optionen, datei], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=90)
    c = subprocess.run(['adb', 'shell', 'cat', datei], text=True, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=90)
    ganz = c.returncode == 0 and c.stdout.lstrip().startswith('<?xml') and c.stdout.rstrip().endswith('</hierarchy>')
    if d.returncode or not ganz: print(f'  uiautomator endete mit {d.returncode}, Datei {"vollständig" if ganz else "fehlt oder unvollständig"}: {d.stdout.strip()[-200:]}', flush=True)
    return c.stdout if ganz else ''
