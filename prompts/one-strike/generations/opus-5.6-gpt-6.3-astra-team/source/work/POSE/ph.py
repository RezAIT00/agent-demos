import sys; sys.path.insert(0,'core')
from common import *
import samurai
for o in samurai.load('A','CLASH').all_objects:
    if o.get('part')=='HANDS': print('HH',o.name,o.get('hand'),o.get('bone'))
