"""Tiny exact-replacement helper used while iterating on src/."""
import os

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')


def sub(f, old, new, count=1):
    p = os.path.join(SRC, f)
    s = open(p, encoding='utf-8').read()
    assert old in s, (f, old[:100])
    s = s.replace(old, new, count)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)


def replace_from(f, marker, new):
    """Replace everything from `marker` to the end of the file."""
    p = os.path.join(SRC, f)
    s = open(p, encoding='utf-8').read()
    s = s[:s.index(marker)] + new
    open(p, 'w', encoding='utf-8', newline='\n').write(s)


def replace_between(f, a, b, new):
    """Replace from marker a (inclusive) up to marker b (exclusive)."""
    p = os.path.join(SRC, f)
    s = open(p, encoding='utf-8').read()
    i = s.index(a)
    j = s.index(b, i)
    s = s[:i] + new + s[j:]
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
