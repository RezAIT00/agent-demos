"""Build all eight field sheets and bind the team's references.

Run 'python atlas.py' from the project root after exporting getAtlas() to
qa/atlas.json. Dependencies: Python 3.10+, numpy, scipy, Pillow, contourpy,
reportlab, pymupdf, Windows typefaces and the project's existing Node + three.
No graphics context, network connection or live page is used.
"""
from pathlib import Path
import argparse
import base64
import io
import json
import math
import os
import re
import subprocess
from urllib.parse import urlsplit

import contourpy
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import pymupdf

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'atlas'
REVIEW = ROOT / 'review' / 'atlas'
NAMES = ('Japan', 'Egypt', 'Iceland', 'Brazil', 'United States', 'India', 'Australia',
         'Kenya', 'Italy', 'Norway', 'Indonesia', 'China', 'Peru', 'Mexico', 'France', 'Canada')
EXTRAS = {'core': 'Core and eclipse', 'light': 'Light', 'life': 'People and animals',
          'train': 'Train and passengers', 'audio': 'Score and sound', 'survey': 'Clearance survey',
          'director': 'Direction and integration'}
W, H, PT = 1680, 1504, .68
PAPER, INK, SOFT, RULE = '#f8f5eb', '#162f36', '#4b6262', '#9eafa5'
RED, WATER, SEA, PURPLE = '#b4391c', '#26758a', '#9ad6d8', '#693e78'
TREE, HOUSE, ROAD = '#376e52', '#343e47', '#fcedca'
SCALE, TOP = .249, 174
A = math.pi / 8
# Names are editorial. A string resolves to the actual target of a scene
# bookmark. A tuple is a surveyed x,z from the corresponding country program.
# Intervals are in metres, with separate contour steps for the low countries.
SITES = [
    ('Inn lane', 25, 'e9d893 b1bd79 67916a 667d69 dfe9e1',
     [('Mount Fuji', (-437, 1800)), ('Lake torii', (-489, 2668)), ('Pagoda', 'pagoda'), ('Paddies', 'action')]),
    ('Bakers’ lane', 10, 'ced28c dbbd72 e5bc7f cf9051 b2784a',
     [('Khufu', (190, 1543)), ('Khafre', (338, 1880)), ('Sphinx', 'sphinx'), ('Lateen sail', 'action')]),
    ('Harbour', 50, 'dbcf9e 869969 667c71 9ab2ad e7f3f0',
     [('Glacier toe', 'ice'), ('Waterfall', 'veil'), ('Geyser', 'steam'), ('Church', 'church')]),
    ('Bus junction', 20, 'eccf93 b3c484 70a16b 4b825f 456854',
     [('Corcovado', (430, 2309)), ('Cable tower', 'bondinho'), ('Beach court', 'dive'), ('Sugarloaf', (703, 3100))]),
    ('Mule trail', 40, 'd6c07e dba473 bc694b cd8451 f2d199',
     [('Sandbar camp', 'camp'), ('Footbridge', (0, 3100)), ('Standing wave', 'action'), ('Watchtower', (723, 3050))]),
    ('Taj Ganj', 5, 'd9c787 bbc77f 95b378 a6a264 ca995e',
     [('Yamuna', 'boat'), ('Taj Mahal', (0, 2790)), ('Garden pool', 'action'), ('Tea stall', 'inside')]),
    ('Oyster quay', 10, 'd7d295 c6bb72 dbad66 c9774f ad543c',
     [('Uluru', (-39, 1210)), ('Dirt road', 'road'), ('Opera House', (-57, 2822)), ('Harbour Bridge', (-180, 3310))]),
    ('Stock enclosure', 20, 'e5cc81 d0b15a a4a364 868d57 a98256',
     [('Soda lake', 'lake'), ('High ridge', (710, 1960)), ('Homestead', 'pen'), ('Mara ford', (0, 3160))]),
    ('Repair yard', 1, 'eee1b5 dac58d b4bd81 98ae80 849a76',
     [('Glassworks', (351, 2792)), ('Rialto', 'rialto'), ('Repair yard', 'slip'), ('Campanile', (-160, 3130))]),
    ('Fishing quay', 40, 'd1c894 91a075 627d74 87929a e2e8e7',
     [('Fjord ridge', (49, 1437)), ('High bridge', (95, 2989)), ('Red loft', 'inside'), ('Trawler', 'action')]),
    ('Village lane', 50, 'e6d785 b4bc63 73a563 427355 84796b',
     [('Mount Agung', (-68, 1380)), ('Temple', 'meru'), ('Sluice gate', 'action'), ('Outrigger cove', 'cove')]),
    ('Tram street', 40, 'ded09a a1b582 68916a 62806b 57695e',
     [('Star Ferry', 'ferry'), ('Central Plaza', (292, 2708)), ('Bank of China', (-183, 2832)), ('Tram line', 'street')]),
    ('Valley town', 50, 'dac788 b4b975 78a065 4b7955 878c70',
     [('Huayna Picchu', (4, 2057)), ('Railway', (398, 2650)), ('Great plaza', (-40, 2740)), ('Terraces', (-40, 2870))]),
    ('Market street', 40, 'dcd89d b4c278 7c9b5c 527751 3e6752',
     [('Monarch grove', 'colony'), ('Bellas Artes', (-65, 2890)), ('Courtyard', 'courtyard'), ('Xochimilco', 'poles')]),
    ('Café terrace', 20, 'e3d29b bdc58a 95b078 8b9d66 6a865f',
     [('Trocadéro', (0, 2400)), ('Seine', (0, 2810)), ('Eiffel Tower', (0, 3035)), ('Métro', 'train')]),
    ('Fishing wharf', 50, 'cdce92 78a26c 477b5b 5d7773 dfe9e6',
     [('Salmon run', 'river'), ('Lions Gate', (-30, 2460)), ('Net loft', 'inside'), ('Orca calf', 'action')])
]
# Cross-section coordinates below come from look targets of the section
# bookmarks. They are reported as blade coordinates, never as world positions.
LINKS = [
    ('The volcanic strait', 'The rail bends around the sea. A wreck lies above the axle and timber piles enter the lagoon below.',
     [('Spring', 'spring'), ('Wreck', 'section'), ('Piled quay', 'quay')]),
    ('Two keels', 'A painted room sits above the Egyptian boat. Across a band of water a trawler passes beneath its keel.',
     [('Painted tomb', 'tomb'), ('Keel gap', 'keel'), ('Trawler', 'norway')]),
    ('The steam fault', 'A vent breaks through the basalt. Between the two water sources, free drops catch the light like lenses.',
     [('Blue ice', 'ice'), ('Vent', 'vent'), ('Water lens', 'lens')]),
    ('The turning lift', 'The cabin turns just outside the granite wall. A ball crosses the gap between two platforms.',
     [('Upper stop', 'terminal'), ('Lift axle', 'axle'), ('Market', 'market')]),
    ('Opposing falls', 'Below the fossil bed, two streams strike each other. The footbridge passes behind the disc of spray.',
     [('Fossil bed', 'fossils'), ('Footbridge', 'bridge'), ('Impact', 'bow')]),
    ('The marigold passage', 'Stairs descend into a chamber of roots and limestone. Across the water, monarchs lift from the wall.',
     [('Stepwell', 'well'), ('Petal', 'petal'), ('Butterflies', 'burst')]),
    ('A harp of iron', 'The bearing takes the load of the arch. Cables carry its vibration to an inspection platform below the axle.',
     [('Bearing', 'bearing'), ('Arch opening', 'eye'), ('Platform', 'platform')]),
    ('Two migrations', 'Hooves cross above a glazed gallery. A school of salmon turns below the narrow walkway.',
     [('Mara ford', 'ford'), ('Ranger', 'ranger'), ('Salmon run', 'run')])
]


def write_sources():
    """Keep authored markdown and make local links work from the atlas."""
    bundles = []
    for i in range(8):
        bundles.append((f'{i+1:02d} · {NAMES[i]} and {NAMES[i+8]}',
                        [(str(i), NAMES[i]), (str(i+8), NAMES[i+8]), ('s'+str(i), 'Shared section')]))
    extra=list(EXTRAS.items())
    if (ROOT/'review/geology/sources.md').is_file():
        extra.insert(1,('geology','Perimeter geology'))
    bundles.append(('Common systems', extra))
    lines = ['# The Great Turn · Field references', '',
             'This is the revised World Slices XXL build. Each group brings the two surface studies together with the notes for the space between them. Numbers in the original studies are source module IDs, starting at zero. The plates and exploration keys start at one.', '',
             '[Open the eight plates](field-atlas.pdf) · [How to read the maps](README.md)', '']
    for k, (title, items) in enumerate(bundles):
        lines.extend([f'- [{title}](#group-{k+1})'])
    count, missing, alternate = 0, [], []
    for k, (title, items) in enumerate(bundles):
        lines.extend(['', '---', '', f'<a id="group-{k+1}"></a>', '', f'## {title}'])
        for ident, label in items:
            path = ROOT / 'review' / ident / 'sources.md'
            if ident == 'light' and not path.is_file() and path.with_name('notes.md').is_file():
                path=path.with_name('notes.md')
                alternate.append(str(path.relative_to(ROOT)))
            if not path.is_file():
                missing.append(ident)
                continue
            count += 1
            s = path.read_text(encoding='utf-8-sig').strip()
            def local_link(m):
                ref = m[1]
                if urlsplit(ref).scheme or ref.startswith(('/', '#', '?')):
                    return m[0]
                new = os.path.relpath(path.parent / ref.split('#')[0], OUT).replace('\\', '/')
                return '](' + new + ('#'+ref.split('#')[1] if '#' in ref else '') + ')'
            s = re.sub(r'\]\(([^()\s]+)\)', local_link, s)
            s = re.sub(r'^(#{1,5}) ', lambda m: '#' * min(6, 3+len(m[1])) + ' ', s, flags=re.M)
            lines.extend(['', f'### {label} · [Study {ident}](../review/{ident}/{path.name})', '', s])
    if missing:
        lines.extend(['', '---', '', 'Study files still pending at assembly time: ' + ', '.join(missing) + '.'])
    (OUT / 'sources.md').write_text('\n'.join(lines)+'\n', encoding='utf8')
    if alternate:
        print('Alternate study used: '+', '.join(alternate))
    print(f'Bound {count}/{count+len(missing)} studies.' + (' Missing: ' + ', '.join(missing) if missing else ''))


def heights(p, key):
    h = np.frombuffer(base64.b64decode(p[key], validate=True), dtype='<i2').astype('f') / 20
    return h.reshape({'h': (p['rows'], p['cols']), 'detail': (161, 161), 'axis': (1551,)}[key])


def rgb(c):
    return tuple(bytes.fromhex(c.strip('#')))


def ramp(h, limits, colors):
    return np.stack([np.interp(h, limits, c) for c in zip(*(rgb(c) for c in colors))], axis=2).astype('f')


def plan_image(i, p, paths, close=False):
    """Project polar survey samples to a Cartesian map with one spatial scale."""
    cx, _, cz = p['views']['street'][0]
    h = heights(p, 'detail' if close else 'h')-p['sea']
    _, step, swatches, _ = SITES[i]
    res = 3 if close else 2
    span = 96 if close and i == 7 else 240
    size = 222 if close else 696
    width, height = size*res, (size if close else 788)*res
    scale = width/span if close else SCALE*res
    x0, z0 = (cx-span/2, cz-span/2) if close else (-width/scale/2, 452)
    # Sample strips to keep the working set small alongside the scene.
    u = np.arange(width, dtype='f')[None,:]/scale+x0
    v = np.arange(height, dtype='f')[:,None]/scale+z0
    field = np.empty((height, width), 'f')
    for j in range(0,height,96):
        z = v[j:j+96]
        if close:
            rows, cols = np.broadcast_arrays((z-cz)/1.5+80, (u-cx)/1.5+80)
        else:
            rows = (np.hypot(u,z)-500)*((h.shape[0]-1)/3100)
            cols = (np.arctan2(u,z)/A+1)*((h.shape[1]-1)/2)
        field[j:j+96] = map_coordinates(h, (rows,cols), order=1, mode='nearest')
    high = max(float(heights(p,'h').max()), 2)
    if i == 8:
        high = 2.2
    seabed = max(1.3, min(48, -float(np.quantile(heights(p,'h'),.009))))
    # Fixed light from upper left, with bathymetry relative to local sea level.
    dz, dx = np.gradient(field)
    dx *= scale * (1.12 if close else 1.6)
    dz *= scale * (1.12 if close else 1.6)
    light = (.72+.49*dx+.49*dz) / np.sqrt(1+dx*dx+dz*dz)
    del dx, dz
    pixels = np.empty((height,width,3),'uint8')
    for j in range(0,height,96):
        f = field[j:j+96]
        colors = ramp(f, [-seabed,-seabed*.45,-seabed*.1,0,.01,high*.08,high*.3,high*.68,high],
                      ['21697a','378d99','68bbba','a5d7c9']+swatches.split())
        shade = light[j:j+96]-.72
        shade = np.clip(shade*np.where(f>0,.63,.25),-.45,.24)
        colors = colors*(1+shade[:,:,None])
        pixels[j:j+96] = np.clip(colors + 7, 0, 255).astype('uint8')
    img = Image.fromarray(pixels)
    d = ImageDraw.Draw(img, 'RGBA')

    def point(x,z):
        return ((x-x0)*scale, (z-z0)*scale)
    def line(pts,color,w):
        d.line([point(*pt) for pt in pts], color, width=max(1,round(w*res)), joint='curve')
    def box(x,z,w,l,color,outline=None):
        d.rectangle([point(x-w/2,z-l/2),point(x+w/2,z+l/2)],color,outline,width=res)
    def circle(x,z,r,color):
        d.ellipse([point(x-r,z-r),point(x+r,z+r)], color)
    # Contours derive from scalar samples. Keep zero separate from the
    # hypsometric contours, including in drowned valleys and lagoons.
    if close:
        xx,zz = cx+np.linspace(-120,120,161), cz+np.linspace(-120,120,161)
    else:
        angle = np.linspace(-A,A,h.shape[1])
        r = np.linspace(500,3600,h.shape[0])[:,None]
        xx,zz = r*np.sin(angle), r*np.cos(angle)
    g = contourpy.contour_generator(xx,zz,h)
    if close:
        step = max(.5,step/4)
    for level in np.arange(0,float(h.max()),step):
        major = (level/step)%5==0
        for arr in g.lines(level):
            pts = [(float(x),float(z)) for x,z in arr]
            if len(pts)>1:
                if not level:
                    line(pts, (245,246,205,225), .91 if not close else 1.25)
                elif len(pts)>3:
                    line(pts, (43,51,41,103 if major else 59), .85 if major else .48)
    def stream(points,color):
        bank=[point(x-w,z) for x,z,w in points]+[point(x+w,z) for x,z,w in points[::-1]]
        d.polygon(bank,color)
    # Raised water and fields that do not follow the sea-level contour.
    if i==0:
        box(-26,3002,1300,315,(106,175,148,147))
        for z in [2855,2890,2926,2957,2996,3032,3066,3133,3158]:
            line([(-675,z),(623,z)],'#7c8949',.9)
    if i==2:
        for arm in paths['coast']:
            stream(arm,'#3f919a')
    if i==5:
        # Setbacks, river terrace, channel, paired halls and flanking walks.
        box(0,2791,300,114,'#deb47e')
        box(0,2790,95.45,95.45,'#f4e8c8')
        box(0,2994,26,287,ROAD)
        for sign in [-1,1]:
            box(127.2*sign,2790,23.54,56.72,HOUSE)
            box(81*sign,2997.4,136,299,'#7f9e59')
            for x in [15,81,142]:
                box(sign*x,2993,4.1 if x==15 else 3.2,287,'#edce99')
            for z in [63,126,200.96,277,338]:
                box(sign*81,2790+z,136,10 if z==200.96 else 3.84,'#edce99')
            for side in [-1,1]:
                circle(46.62*sign,2790+side*46.62,3.94,HOUSE)
        for z,n,w in [[125.75,129.5,4.86],[201,21,10.85],[277.75,132.5,4.86]]:
            box(0,2790+z,2*w,n,'#359591')
        b,e=28.45,19.25
        d.polygon([point(x,2790+z) for x,z in [(-b,-e),(-e,-b),(e,-b),(b,-e),
                  (b,e),(e,b),(-e,b),(-b,e)]],HOUSE)
        box(0,3155,39.32,27.62,HOUSE)
    if i==12:
        # Widths come from the walking function, including the taper.
        for a,b,z in paths['terraces']:
            line([(a,z),(b,z)],'#c2be77',.8)
        for x in [-50,-30,-15,22,48]:
            line([(x-40,2549),(x-40,2795)],'#5c583f',.55)
    if i==13:
        if p.get('islands'):
            for x,z,w,l in p['islands']:
                box(x,z,w,l,'#9bab59')
        else:
            # Older surveys have no island outlines. Map the cultivated
            # belts with stipple, avoiding fictitious individual parcels.
            for a,b in [(-105,-35),(-22,55),(68,173),(185,276),(291,376)]:
                for x,shore in paths['inlet']:
                    if abs(x)<15 or abs(x)>.399*(3190+a):
                        continue
                    start=max(3190+a,shore+12)
                    end=min(3190+b,math.sqrt(3591**2-x*x))
                    if end-start>=24:
                        line([(x,start),(x,end)],(200,214,104,164),max(1.4,6*scale/res))
    if i==14:
        box(0,2810,33,191,ROAD)
        for a in [-1,1]:
            for b in [-1,1]:
                box(53.4*a,3035+53.4*b,15,15,HOUSE)
    if i==15:
        stream(paths['river'],'#308094')
    for x,z,r in p['trees']:
        if not (x0<x<x0+width/scale and z0<z<z0+height/scale):
            continue
        r = min(r,10)
        circle(x,z,max(r,1.2), (26,76,49,118))
        if close:
            circle(x-r*.25,z-r*.24,r*.69,(113,143,69,129))
    for row in p['roads']:
        d.polygon([point(x,z) for x,z in zip(row[0::2],row[1::2])], ROAD)
    # The stone entries of Norway are breakwater boulders. Avoid assigning
    # any of them to buildings. The paved quays and low podiums use a lighter ink.
    for row in sorted(p['footprints'], key=lambda row:row[9]):
        if row[-1] == 'stone':
            continue
        pts = [point(x,z) for x,z in zip(row[:8:2],row[1:8:2])]
        x,z = pts[0]
        if close and (max(x for x,y in pts)<0 or max(y for x,y in pts)<0 or
                      min(x for x,y in pts)>width or min(y for x,y in pts)>height):
            continue
        height_m = row[9]-row[8]
        tone = (62,65,65,225) if height_m>4 else (87,84,78,198)
        if close:
            d.polygon([(x+2*res,z+2*res) for x,z in pts],(45,49,51,70))
        d.polygon(pts,tone,(244,224,177,186) if close else None,width=1)
    def route(points, weight=1.5):
        line(points,'#ffebc1',weight+1.35)
        line(points,'#863d29',weight)
    # Supplemental plan features use the same terrain closures as the scene.
    if i==0:
        route([(-720,2880),(756,2880)],1)
    if i==1:
        for x,z,y,w,_,_ in paths['giza']:
            s=w/2
            for k,color in enumerate(['#f5deaf','#ae7746','#794d36','#d59f5d']):
                edge = [(-s,-s),(s,-s),(s,s),(-s,s),(-s,-s)]
                d.polygon([point(x,z)]+[point(x+u,z+v) for u,v in edge[k:k+2]],color)
            d.rectangle([point(x-s,z-s),point(x+s,z+s)],outline='#63442e',width=2)
    if i==3:
        route(paths['cable'],1.1)
        for x,z in paths['cable']:
            circle(x,z,10,HOUSE)
    if i==4:
        for run in paths['trail']:
            route(run,1 if not close else 1.65)
        route([(-78,math.sqrt(3137**2-78**2)),(78,math.sqrt(3063**2-78**2))],1.1)
        circle(723,3050,4.572,HOUSE)
    if i==6:
        route(paths['road'],1.3)
    if i==7:
        vx,vz=paths['kenya']
        for x,z,rx,rz in [(0,0,32,31),(-9,-12,7.4,6.12)]:
            for a in (0,math.pi):
                line([(vx+x+rx*math.cos(t),vz+z+rz*math.sin(t)) for t in np.linspace(a+.39,a+math.pi+.15,80)],'#745233',1.1)
        box(vx,vz,6.91,5.14,HOUSE)
        for x,z,theta,s in paths['huts']:
            pts = [(2.77*s*math.sin(t),2.30*s*math.cos(t)) for t in np.linspace(0,math.tau,25)]
            d.polygon([point(vx+x+u*math.cos(theta)+v*math.sin(theta),vz+z+v*math.cos(theta)-u*math.sin(theta)) for u,v in pts],HOUSE)
    if i==11:
        route([(0,2640),(0,3280)],1)
    if i==12:
        route(paths['peru'],1.15)
    if i==14:
        route([(139,2564),(139,3396)],1.15)
    if i==15:
        # Wharves stand over open water. Use measured deck bounds and marks
        # for the market frontages whose individual widths vary with the seed.
        box(-538,2911.9,202,38.7,'#b69d78','#635245')
        box(-453,2924,13.54,11.87,HOUSE)
        for k in range(12):
            if k not in (0,4,9):
                line([(-453-15*k+j,2917.86) for j in [-4.5,4.5]],HOUSE,2.6)
            if k not in (3,8):
                line([(-457-15*k+j,2904.74) for j in [-4.5,4.5]],HOUSE,2.6)
        line([(-625,2938),(-445,2938)],ROAD,1.75)
        for x in [-513,-588]:
            line([(x,2930),(x,2938)],ROAD,1.7)
    return img


# All layout coordinates below are in a single top-left drawing frame.
def fonts():
    folder = Path(os.environ.get('WINDIR','C:/Windows')) / 'Fonts'
    for n,tt in [('serif','georgia'),('italic','georgiai'),('body','segoeui'),
                 ('bold','segoeuib'),('mono','consola'),('number','consolab')]:
        pdfmetrics.registerFont(TTFont(n,str(folder/(tt+'.ttf'))))


def label(x,y,s,face='body',size=17,color=INK,align='left',limit=None):
    s=str(s)
    w=pdfmetrics.stringWidth(s,face,size)
    if limit is not None and w>limit:
        size*=limit/w
        w=limit
    if align=='right':
        x-=w
    elif align=='center':
        x-=w/2
    if x<0 or x+w>W or y<0 or y>H:
        raise ValueError('Label outside sheet: '+s)
    c.setFont(face,size)
    c.setFillColor(HexColor(color))
    c.drawString(x,H-y,s)
    return w


def poly(points,fill=None,stroke=None,width=1,closed=True,dash=()):
    p=c.beginPath()
    for j,(x,y) in enumerate(points):
        (p.moveTo if j==0 else p.lineTo)(x,H-y)
    if closed:
        p.close()
    if fill:
        c.setFillColor(HexColor(fill))
    if stroke:
        c.setStrokeColor(HexColor(stroke))
        c.setLineWidth(width)
        c.setDash(list(dash))
    c.drawPath(p,stroke=int(bool(stroke)),fill=int(bool(fill)))
    c.setDash([])
    return p


def line(x,y,X,Y,color=RULE,w=1,dash=()):
    poly([(x,y),(X,Y)],None,color,w,False,dash)


def rect(x,y,w,h,fill=None,stroke=None,weight=1,dash=()):
    return poly([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],fill,stroke,weight,True,dash)


def circle(x,y,r,fill,stroke=None,weight=1):
    if fill:
        c.setFillColor(HexColor(fill))
    if stroke:
        c.setStrokeColor(HexColor(stroke))
        c.setLineWidth(weight)
    c.circle(x,H-y,r,stroke=int(bool(stroke)),fill=int(bool(fill)))


def number(x,y,text,small=False):
    r=10.5 if small else 11.6
    circle(x,y,r,INK,PAPER,1.6 if not small else .5)
    label(x,y+5,str(text),'number',15 if small else 16,PAPER,'center')


def diamond(x,y,r=6):
    poly([(x-r,y),(x,y-r),(x+r,y),(x,y+r)],RED,PAPER,1.45)


def image(img,x,y,w,h):
    c.drawImage(ImageReader(img),x,H-y-h,w,h)


def text_lines(x,y,body,width,face='body',size=17,color=INK,leading=24):
    row=''
    for word in body.split():
        s=(row+' '+word).strip()
        if pdfmetrics.stringWidth(s,face,size)>width:
            label(x,y,row,face,size,color)
            y+=leading
            row=word
        else:
            row=s
    label(x,y,row,face,size,color)
    return y


def scale_bar(x,y,length,text):
    rect(x,y,length,5,PAPER,INK,1)
    for j in [0,2]:
        rect(x+j*length/4,y,length/4,5,INK)
    label(x+length+9,y+7,text,'mono',14,INK)


def masthead(i):
    # This miniature index follows the actual order of the eight blades.
    x,y=65,43
    for k in range(8):
        a=math.pi/2+math.pi*k/4
        pts=[(x+r*math.cos(t),y+r*math.sin(t)) for r,sgn in [(22,1),(6,-1)]
             for t in np.linspace(a-sgn*(A-.037),a+sgn*(A-.037),13)]
        poly(pts,RED if i==k else INK)
    circle(x,y,3,RED)
    label(105,49,'WORLD SLICES XXL','bold',19)
    line(299,33,299,54,SOFT)
    label(319,50,'The Great Turn','italic',22)
    label(W/2,48,'F I E L D    A T L A S','bold',16,INK,'center')
    label(W-165,49,'PAIRED LANDSCAPES','bold',15,SOFT,'right')
    label(W-43,50,f'{i+1:02d} / 08','number',23,RED,'right')
    line(42,79,W-42,79,INK,1.5)


def local_pin(x,y,inside=False):
    if inside:
        circle(x,y,5.2,PURPLE,PAPER,1.8)
    else:
        for dx,dy in ((0,1),(1,0)):
            line(x-dx*8,y-dy*8,x+dx*8,y+dy*8,PAPER,3.7)
            line(x-dx*8,y-dy*8,x+dx*8,y+dy*8,PURPLE,1.8)


def plan(i,side,paths):
    p=data['plans'][i]
    district,step,_,sites=SITES[i]
    # t increases toward +Z, as in the face-local coordinate system.
    left=42+side*819
    right=left+777
    center=left+388.5
    def point(x,z):
        return center+SCALE*x, TOP+SCALE*(z-452)
    def arc(r):
        return [point(r*math.sin(a),r*math.cos(a)) for a in np.linspace(-A,A,181)]
    def label_site(n):
        title,pos=sites[n-1]
        if isinstance(pos,str):
            x,_,z=p['views'][pos][1]
        else:
            x,z=pos
        return title,x,z
    label(left,138,'AB'[side],'serif',45,RED)
    name_x=left+54
    line(left+41,102,left+41,138,RED,1)
    label(name_x,138,p['name'],'serif',45)
    label(right,121,'FACE  '+('B' if side else 'A')+'   /   '+('SHIFT + ' if side else 'KEY ')+str(i%8+1),'number',16,SOFT,'right')
    label(right,143,'CONTOURS  '+str(step)+' m','mono',14,SOFT,'right')
    shape=arc(500)+arc(3600)[::-1]
    c.saveState()
    c.clipPath(poly(shape),stroke=0)
    image(plan_image(i,p,paths),center-348,TOP,696,788)
    # Mark the cut along the radial centreline and the unshifted opening.
    for r in (1000,2000,3000):
        c.saveState()
        c.setStrokeAlpha(.39)
        poly(arc(r),None,PAPER,1,False,(4,4))
        c.restoreState()
    line(*point(0,500),*point(0,3600),PAPER,2.2,(9,4,2,4))
    line(*point(0,500),*point(0,3600),INK,1.1,(9,4,2,4))
    if i in (0,8):
        for color,w in [(PAPER,4.6),(RED,2.5)]:
            line(*point(0,1420),*point(0,3600),color,w)
    # Shared opening projects through the same x interval on both surfaces.
    x,y=point(-110,3370)
    rect(x,y,220*SCALE,230*SCALE,None,PAPER,3)
    rect(x,y,220*SCALE,230*SCALE,None,RED,1.7,(6,3))
    c.restoreState()
    poly(shape,None,INK,1.25)
    label(center,TOP-5,'500','mono',14,SOFT,'center')
    for r in range(750,3501,250):
        large=r%500==0
        for sgn in [-1,1]:
            x,y=point(sgn*r*math.sin(A),r*math.cos(A))
            line(x,y,x+sgn*(9 if large else 4),y-3 if large else y-1.5,INK,1)
            if r%1000==0 and sgn==-1:
                label(x-12,y+2,str(r),'mono',14,SOFT,'right')
    # Outer gallery target, with the B abscissa reversed in its local plan.
    bx,_,bz=data['sections'][i%8]['section'][1]
    sx,sz=point(-bx if side else bx,bz)
    diamond(sx,sz,7)
    label(center+66,TOP+801,'3,600 m','mono',15,SOFT,'center')

    # Detail inset and coordinate key occupy the margins of the sector.
    x,y=left,190
    label(x,174,'DETAIL','bold',14,PURPLE)
    label(x+222,174,district,'bold',15,INK,'right',154)
    span=96 if i==7 else 240
    ox,_,oz=p['views']['street'][0]
    ux,uy=point(ox-span/2,oz-span/2)
    rect(ux,uy,span*SCALE,span*SCALE,None,PAPER,3.3)
    rect(ux,uy,span*SCALE,span*SCALE,None,PURPLE,1.95)
    image(plan_image(i,p,paths,True),x,y,222,222)
    rect(x,y,222,222,None,PURPLE,1.6)
    xx,_,zz=p['views']['inside'][0]
    ax,az=(xx-ox)*222/span,(zz-oz)*222/span
    if max(abs(ax),abs(az))<106:
        local_pin(x+111+ax,y+111+az,True)
    local_pin(x+111,y+111)
    label(x,y+242,f'X {round(ox):+d}   Z {round(oz)}','mono',14,SOFT)
    label(x+222,y+242,f'{span} m','number',14,PURPLE,'right')
    # Locator key. Points have short spokes to avoid masking the sites
    # themselves, even when the building is only a few metres across.
    kx=right-188
    label(kx,174,'PLACES','bold',14,RED)
    label(right,174,'X  /  Z   m','mono',14,SOFT,'right')
    keys=[]
    points=[point(*label_site(n)[1:]) for n in range(1,5)]
    for n in range(1,5):
        title,px,pz=label_site(n)
        x,y=points[n-1]
        ky=204+(n-1)*55
        number(kx+10,ky,n,True)
        label(kx+30,ky+5,title,'bold',17,INK,limit=160)
        label(kx+30,ky+26,f'{round(px):+d} / {round(pz)}','mono',15,SOFT)
        # Place each key clear of other dots, the detail outline and the edge.
        choices=[]
        for j,(dx,dy) in enumerate([(27,-21),(-27,-21),(30,15),(-30,15),(0,-35),(0,35),(38,0),(-38,0)]):
            X,Y=x+dx,y+dy
            xp,zp=(X-center)/SCALE,(Y-TOP)/SCALE+452
            score=j
            if abs(xp)>zp*math.tan(A)-54 or math.hypot(xp,zp)>3540:
                score+=90
            if ux-14<X<ux+span*SCALE+14 and uy-14<Y<uy+span*SCALE+14:
                score+=30
            score+=sum(180 for u,v in keys if math.hypot(X-u,Y-v)<28)
            score+=sum(140 for u,v in points if math.hypot(X-u,Y-v)<20)
            choices.append((score,X,Y))
        _,X,Y=min(choices)
        keys.append((X,Y))
        line(x,y,X,Y,PAPER,3.4)
        line(x,y,X,Y,INK,1.3)
        circle(x,y,3.45,RED,PAPER,1.1)
        number(X,Y,n)
    scale_bar(left,474,SCALE*500,'500 m')
    label(left,505,'PLAN SCALE','bold',13,SOFT)
    xx,yy=right-127,464
    for u,v,t,tx,ty in [(1,0,'+X',66,5),(0,1,'+Z',-8,76)]:
        line(xx,yy,xx+56*u,yy+56*v,INK,1.4)
        poly([(xx+56*u,yy+56*v),(xx+46*u+4*v,yy+46*v+4*u),(xx+46*u-4*v,yy+46*v-4*u)],INK)
        label(xx+tx,yy+ty,t,'number',15,SOFT)
    circle(xx,yy,2.3,INK)


def legend(i):
    y=1007
    line(42,989,W-42,989,INK,1.25)
    line(42,1031,W-42,1031,RULE)
    x=43
    items=[('block','Built footprint'),('road','Paving'),('tree','Canopy'),('water','Water'),
           ('path','Route'),('window','Detail area'),('pin','Street or trail'),('inside','Interior'),('gallery','Shared cut')]
    if i==0:
        items.insert(5,('rail','Through rail'))
    widths=[32+pdfmetrics.stringWidth(t,'body',16) for _,t in items]
    space=(W-86-sum(widths))/(len(items)-1)
    for (k,t),w in zip(items,widths):
        if k=='block':
            rect(x+1,y-6,12,13,HOUSE)
            rect(x+14,y-6,6,8,HOUSE)
        elif k=='tree':
            for dx,dy in [(5,3),(15,3),(11,-4)]:
                circle(x+dx,y+dy,5,TREE)
        elif k=='water':
            rect(x,y-5,21,11,WATER)
        elif k=='road':
            rect(x,y-4,21,8,ROAD,SOFT,.8)
        elif k in ('path','rail'):
            line(x,y,x+21,y,RED if k=='rail' else '#863d29',4 if k=='rail' else 1.8)
        elif k=='window':
            rect(x+2,y-7,16,15,None,PURPLE,1.8)
        elif k=='gallery':
            diamond(x+10,y,7)
        else:
            local_pin(x+10,y,k=='inside')
        label(x+32,y+6,t,'body',16)
        x+=w+space



def profile(i):
    x0=124
    mid=1260
    sx=.325
    sy=sx*.5
    right=x0+3100*sx
    def pt(z,h):
        return x0+sx*(z-500),mid-h*sy
    label(42,1066,'RADIAL SECTION','bold',17,INK)
    label(232,1066,'X = 0','mono',16,SOFT)
    label(right,1066,'Z increases toward the rim. Heights are drawn at half scale.','body',16,SOFT,'right')
    # Solid rock envelope measured along the common axis. Hatching is
    # graphic fill only, independent of the geology of each side.
    h1=450+heights(data['plans'][i],'axis')
    h2=-450-heights(data['plans'][8+i],'axis')
    zz=np.arange(500,3601,2)
    if (h1<=h2).any():
        raise ValueError('Section crossing')
    for z in [500,1000,1500,2000,2500,3000,3600]:
        x,_=pt(z,0)
        line(x,1087,x,1444,'#c3c9bb',.8,(3,4))
        line(x,1440,x,1446,INK,1.1)
        label(x,1464,f'{z:,}','mono',15,SOFT,'center')
    label(x0-32,1464,'Z m','number',15,INK,'right')
    label(x0-19,1105,'Y m','number',15,INK,'right')
    for z in range(500,3601,100):
        x,_=pt(z,0)
        line(x,1440,x,1443,INK,.8)
    line(x0,1440,right,1440,RULE)
    for j,(hh,k) in enumerate([(h1,1),(h2,-1)]):
        surface=[pt(z,h) for z,h in zip(zz,hh)]
        outline=surface+[pt(3600,0),pt(500,0)]
        fill=['#d7ae82','#b8896c'][j]
        c.saveState()
        c.clipPath(poly(outline,fill),stroke=0)
        for d in range(-230,1260,7):
            x=x0+d
            line(x,mid,x+220,mid-220*k,['#bb956f','#a4765a'][j],.7)
        c.restoreState()
        # Marine fill spans only between the walking surface and datum.
        dry=[pt(z,k*max(450,k*h)) for z,h in zip(zz,hh)]
        poly(surface+dry[::-1],SEA)
        poly(surface,None,'#553e32',1.35,False)
        poly(dry,None,INK,.9,False)
    for y in (450,0,-450):
        _,v=pt(500,y)
        line(103,v,right,v,INK,1 if y==0 else .8,(8,4,2,4) if y==0 else (3,4))
        label(90,v+5,f'{y:+d}' if y else '0','number',16,INK,'right')
    for x,z in [(x0,500),(right,3600)]:
        a=0 if z==500 else -1
        line(x,pt(z,max(h1[a],450))[1],x,pt(z,min(h2[a],-450))[1],INK,1.1)
    # Structural opening from the same cut limits as gallery() in ground.js.
    half=450 if i==0 else 70
    x,y=pt(3370,half)
    rect(x,y,right-x,2*sy*half,'#7fc3c6' if i==0 else PAPER,RED,1.1)
    if i==0:
        track=[pt(z,h) for h,z in data['rail']]
        for color,w in [(PAPER,4.1),(RED,2.1)]:
            poly(track,None,color,w,True)
    if i==3:
        a,b=pt(3609,450)
        line(a,b,a,pt(3609,-450)[1],PAPER,4.2)
        line(a,b,a,pt(3609,-450)[1],RED,2.3)
    # Project the section target parallel to X.
    _,by,bz=data['sections'][i]['section'][1]
    diamond(*pt(bz,by),7)
    for j,k in enumerate([1,-1]):
        y=mid-37*k
        name='AB'[j]+'   '+NAMES[8*j+i]
        label(x0+20,y+5,name,'bold',17,INK)
    label(x0-19,mid+26,'AXLE','bold',12,SOFT,'right')
    for z,w in [(500,'SHAFT'),(3600,'RIM')]:
        x,_=pt(z,0)
        label(x+(33 if z==500 else -38),1464,w,'bold',13,SOFT,'left' if z==500 else 'right')
    left=1190
    line(1164,1054,1164,1468,RULE)
    title,description,rows=LINKS[i]
    label(left,1066,'AT THE RIM','bold',16,RED)
    label(left,1111,title,'serif',33,INK,limit=446)
    bottom=text_lines(left,1148,description,437,size=18,leading=25)
    if bottom>1223:
        raise ValueError('Rim copy too long')
    columns=[left+255,left+340,left+443]
    label(left,1256,'SIGHT POINT','bold',14,SOFT)
    for x,heading in zip(columns,['X','Y','Z']):
        label(x,1256,heading,'number',16,SOFT,'right')
    line(left,1268,W-42,1268,INK,1.2)
    for n,(name,key) in enumerate(rows):
        a,b,d=data['sections'][i][key][1]
        y=1295+40*n
        label(left,y,name,'bold',16)
        for x,v in zip(columns,[a,b,d]):
            label(x,y,f'{v:.1f}','mono',17,INK,'right')
        line(left,y+12,W-42,y+12,RULE,.7)
    label(left,1424,'Blade metres. Positive Y points toward face A.','body',16,SOFT,limit=448)
    label(left,1448,'B reverses X and Y around the Z axis.','body',16,SOFT)


def base_name(i):
    return f'{i+1:02d}-{NAMES[i].replace(" ","-")}-{NAMES[i+8]}'


def draw(sheets):
    global c,data
    file=ROOT/'qa'/'atlas.json'
    if not file.exists():
        raise SystemExit('Missing qa/atlas.json. Export the full scene with window.getAtlas() first.')
    data=json.loads(file.read_text(encoding='utf-8-sig'))
    if (data.get('schema')!=1 or tuple(p['name'] for p in data['plans'])!=NAMES
            or len(data['sections'])!=8):
        raise ValueError('Incompatible atlas export')
    paths=json.loads(subprocess.check_output(['node',str(REVIEW/'paths.cjs')],cwd=ROOT))
    fonts()
    buf=io.BytesIO()
    c=Canvas(buf,pagesize=(W*PT,H*PT),pageCompression=1,invariant=1)
    c.setAuthor('World Slices XXL')
    c.setTitle('The Great Turn | Field atlas')
    for i in sheets:
        c.bookmarkPage('sheet'+str(i))
        c.addOutlineEntry(f'{i+1:02d}   {NAMES[i]} / {NAMES[i+8]}','sheet'+str(i))
        c.scale(PT,PT)
        c.setLineJoin(1)
        rect(0,0,W,H,PAPER)
        masthead(i)
        line(W/2,102,W/2,966,RULE,.9)
        for side in (0,1):
            plan(i+8*side,side,paths)
        legend(i)
        profile(i)
        line(42,1483,W-42,1483,INK,1.4)
        c.showPage()
        print('Drew',base_name(i),flush=True)
    c.save()
    pdf=buf.getvalue()
    final=sheets==list(range(8))
    output=OUT if final else REVIEW
    with pymupdf.open(stream=pdf,filetype='pdf') as doc:
        assert len(doc)==len(sheets)
        for page,i in zip(doc,sheets):
            text=page.get_text()
            assert NAMES[i] in text and NAMES[i+8] in text and LINKS[i][0] in text
            for block in page.get_text('blocks'):
                assert block[0]>=0 and block[2]<=page.rect.width and block[1]>=0 and block[3]<=page.rect.height
            pix=page.get_pixmap(matrix=pymupdf.Matrix(2/PT,2/PT),alpha=False)
            pix.save(str(output/(base_name(i)+'.png')))
    (output/'field-atlas.pdf').write_bytes(pdf)
    if final:
        write_guide()



def write_guide():
    lines=['# Field atlas of The Great Turn', '',
           '[Open the eight-sheet field atlas](field-atlas.pdf) · [References and design decisions](sources.md)', '',
           'The pair number is the exploration key. Add Shift to visit the reverse face. The small disc at the top of each sheet locates the blade before the gaps open.', '',
           '| Key | Surface A | Surface B | Shared section |', '| --- | --- | --- | --- |']
    for i in range(8):
        lines.append(f'| [{i+1:02d}]({base_name(i)}.png) | {NAMES[i]} | {NAMES[i+8]} | {LINKS[i][0]} |')
    fields = ('Individual chinampas come from the surveyed land blocks above the water.' if data['plans'][13].get('islands')
              else 'The pale green hatching in Mexico marks the cultivated belts between canals. This survey has no individual island outlines.')
    lines.extend(['', '## Read a sheet', '',
        'Each plan looks straight down onto its own face. Local X increases to the right and Z runs down the sheet toward the rim. The curved reference lines are at radii of 1,000, 2,000 and 3,000 metres. The dashed line down the middle marks the section at X = 0. Each 45° sector begins at a radius of 500 m and ends at 3,600 m. The maps use the local frame before any outward movement.', '',
        'The red point at the end of each numbered leader locates a place or a bookmark target. The violet frame enlarges the neighbourhood around the street or trail camera. The cross marks its position. The dot marks the interior camera when it falls inside the detail. The printed width is 240 m on each side of the square, except at the small Kenyan enclosure where it is 96 m.', '',
        'The two terrain profiles are sampled along the same cut every 2 m. Both use the blade’s roll axis as zero. The A datum is +450 m and B is -450 m. The diagram uses half the horizontal scale for heights. A red outline marks the structural opening in the outer wall. The diamond locates the principal section sight point projected along X. The table lists additional look targets in blade coordinates, rounded to 0.1 m. The through railway on sheet 01 follows the actual track function, including its return loop. The lift on sheet 04 stands 9 m outside the wall.', '',
        '## Survey and limits', '',
        'These are maps of the authored landscapes. The terrain comes from the live walking and edge-height sampler at 257 bearings and 315 radii. Street squares use a 1.5 m grid. Samples are rounded to 5 cm. Colour ramps vary by country to keep relief visible. The contour intervals refer to the large plans. In the details, contours are one quarter of that interval, with a 0.5 m minimum. The shading and rock hatching are cartographic treatments. Neither represents geological contacts.', '',
        fields, '',
        'Water marks terrain up to the local sea datum, supplemented by the Japanese paddy area, the Taj reflecting pool, Icelandic glacial channels and the Canadian salmon stream. Other elevated pools, irrigation, surf, individual waves and shader displacement are omitted. A few custom meshes sit above or replace the sampled ground, including the Rio summits and some quays. In narrow channels, along the terrain cuts and at the first railway, the sampled waterline can differ from the visible one.', '',
        'Dark blocks are selected projections of static building masses and other substantial structures. They can include piers and podiums. The main extraction uses upright box instances at least 2.1 m across, 1.9 m high and 14 m² in plan. Thin walls, custom roofs, bridges, stilt buildings and individually drawn structures can be incomplete. Selected pyramid bases, the Taj complex, hut outlines, terraces and the fishing wharf supplement that layer. Short strokes on the Canadian quay mark market fronts. Paving comes from asphalt meshes and can include courts. Canopy symbols show a sample of large crown instances. Neither layer is exhaustive.', '',
        'Fine russet lines pick out the cross-valley viaduct, Rio cable route, canyon trail and bridge, outback road, Hong Kong tramway, valley railway and Métro on the relevant plates. Their widths are increased for legibility. They show alignments, without implying a continuous path between different transport systems.', '',
        '## Rebuild', '',
        'Load the full scene with the atlas module after assembly. Once the scene is ready, save the result of `JSON.stringify(window.getAtlas())` directly to `qa/atlas.json`. Run `python atlas.py` in the project folder to refresh the PDF, PNGs and source book. `python atlas.py --sources-only` rebinds the studies without redrawing the sheets.', '',
        'The drawing script uses NumPy, SciPy, Pillow, contourpy, ReportLab, PyMuPDF, Georgia, Segoe UI and Consolas. The supplementary alignment sampler uses the project’s Node and three.js installation. It evaluates the country functions without running the scene or opening a browser.'])
    (OUT/'README.md').write_text('\n'.join(lines)+'\n',encoding='utf8')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources-only',action='store_true',help='Collect the studies without redrawing the maps')
    parser.add_argument('--proof',nargs='+',type=int,choices=range(1,9),help='Inspect individual sheets in review/atlas')
    args=parser.parse_args()
    OUT.mkdir(exist_ok=True)
    REVIEW.mkdir(parents=True,exist_ok=True)
    if not args.proof:
        write_sources()
    if not args.sources_only:
        draw([k-1 for k in args.proof] if args.proof else list(range(8)))
