"""t_html.py - smoke-test film.html in headless Edge: screenshot of the idle page, and a #selftest load that reports
the decoded video size/duration through document.title."""
import os, subprocess, sys, re, time
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
UD = os.path.join(ROOT, 'work', 'edge_profile')
html = os.path.join(ROOT, 'film.html').replace('\\', '/')
shot = os.path.join(ROOT, 'work', 'html_idle.png')
t0 = time.time()
subprocess.run([EDGE, f'--user-data-dir={UD}', '--no-first-run', '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1600,900', f'--screenshot={shot}',
                '--virtual-time-budget=3000', 'file:///' + html], timeout=300, capture_output=True)
print('screenshot', os.path.exists(shot), time.time() - t0)
r = subprocess.run([EDGE, f'--user-data-dir={UD}', '--no-first-run', '--headless=new', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--dump-dom',
                    '--virtual-time-budget=30000', 'file:///' + html + '#selftest'], timeout=600, capture_output=True, text=True)
m = re.search(r'<title>(.*?)</title>', r.stdout, re.S)
print('title:', m.group(1) if m else None, time.time() - t0)
