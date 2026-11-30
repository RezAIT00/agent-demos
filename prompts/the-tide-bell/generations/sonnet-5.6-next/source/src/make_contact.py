"""make_contact.py - contact sheet (several frames from every shot) + one full-size still per shot + 1:1 crops."""
import os, sys
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FR = os.path.join(ROOT, 'work', 'frames')
OUT = os.path.join(ROOT, 'stills')
os.makedirs(OUT, exist_ok=True)

SHOTS = [(0, 168, '1  Night Sea'), (168, 336, '2  The Belfry'), (336, 432, '3  The Otter'), (432, 600, '4  The Rope'), (600, 768, '5  The Answer'),
         (768, 936, '6  The Town Rings'), (936, 1056, '7  Sunrise'), (1056, 1248, '8  The Drowned Town'), (1248, 1440, '9  The Small Bell')]


def load(i):
    p = os.path.join(FR, '%05d.png' % min(i, 1439))
    return cv2.imread(p)


def main():
    cols, tw = 6, 440
    th = int(tw * 1152 / 2048)
    rows = []
    for (a, b, name) in SHOTS:
        idx = np.linspace(a + 3, b - 4, cols).astype(int)
        tiles = []
        for i in idx:
            im = cv2.resize(load(i), (tw, th), interpolation=cv2.INTER_AREA)
            cv2.putText(im, f'{i}  {i/24:.2f}s', (8, th - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (235, 235, 235), 1, cv2.LINE_AA)
            tiles.append(im)
        row = np.concatenate(tiles, 1)
        label = np.zeros((26, row.shape[1], 3), np.uint8)
        cv2.putText(label, 'SHOT ' + name, (8, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
        rows.append(label)
        rows.append(row)
    sheet = np.concatenate(rows, 0)
    cv2.imwrite(os.path.join(OUT, 'contact_sheet.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 92])
    print('contact sheet', sheet.shape)
    # one full-size still per shot (middle of the shot's key beat)
    keys = [96, 262, 410, 510, 640, 800, 1010, 1150, 1290]
    for n, (k, (a, b, name)) in enumerate(zip(keys, SHOTS), 1):
        im = load(k)
        cv2.imwrite(os.path.join(OUT, f'shot{n}_frame{k:04d}.png'), im)
    # title card + last frames
    cv2.imwrite(os.path.join(OUT, 'title_frame1405.png'), load(1405))


if __name__ == '__main__':
    main()
