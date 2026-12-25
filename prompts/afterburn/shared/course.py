"""Shared world space in metres, radians, seconds. X right, Y race direction, Z up."""
import math
from math import sin,cos,pi,atan2,sqrt
from mathutils import Vector, Euler, Matrix
FPS=24
DURATION=40
V=56.0
TIMES=(0,2,4,7,10,13,16,18,21,24,27,30,32,35,37.5,40)
GATES=(3.78,8.70,11.72,15.05,17.77,20.96,24.04,28.65,31.54,35.74,39.0)
def fr(t):return round(t*FPS)+1
def sec(f):return (f-1.)/FPS
def step(t,a,b):
 u=min(1,max(0,(t-a)/(b-a)))
 return u**3*(10+u*(6*u-15))
def center(t):
 # changes in course ~200m apart with a descent and a climb
 x=33*sin(t*.504-1.3)+14*sin(.905*t+.7)-14*cos(t*.32)
 z=161-105*step(t,3.4,9.1)+10*sin(.622*t+.77)+6*sin(.938*t)-12*step(t,13.2,18.1)+19*step(t,23,26.5)-12*step(t,26.2,30)+122*step(t,30.65,36.85)
 return Vector((x,V*t,z))
def tangent(t):return (center(t+.008)-center(t-.008)).normalized()
def right(t):return tangent(t).cross(Vector((0,0,1))).normalized()
def yaw(t):
 d=tangent(t);return -atan2(d.x,d.y)
def pitch(t):
 d=tangent(t);return atan2(d.z,math.hypot(d.x,d.y))
def pos(t,x=0,z=0):return center(t)+right(t)*x+Vector((0,0,z))
def point(y,x=0,z=0):return pos(y/V,x,z)
def rot(t,tilt=False):return Euler((pitch(t) if tilt else 0,0,yaw(t)),'XYZ')
def basis(t,tilt=False):return rot(t,tilt).to_matrix()
def axis(t):return (right(t),tangent(t),right(t).cross(tangent(t)))
def pair(i,t):
 # return track time, lateral, vertical. Rival leads at first, loses it, regains it, then loses the race.
 if i==0:return t, -4.55+1.53*sin(t*.88+.3)+1.92*sin(t*.364), .59*sin(1.67*t)+.46*cos(2.4*t)
 ahead=5-12*step(t,-.68,2.8)+21*step(t,5.78,9.96)-12*step(t,10.48,14.3)+6*step(t,14.95,17.98)-13*step(t,20.72,24.9)+17*step(t,25.36,29.87)-18*step(t,31.51,35.63)+5.0*step(t,36.02,38.8)-10*step(t,38.50,40.6)
 return t+ahead/V, 4.55+1.51*sin(t*.88+.53)+1.92*sin(t*.364), .70*cos(t*1.8+.5)+.47*sin(t*2.2)
def loc(i,t):
 tt,x,z=pair(i,t)
 return pos(tt,x,z)
def pose(i,t):
 v=(loc(i,t+.018)-loc(i,t-.018))/.036
 # differential curve estimates give positive bank with right wing lowered for right bends
 acc=(loc(i,t+.17)+loc(i,t-.17)-loc(i,t)*2)/(.17**2)
 bank=.50*atan2(acc.dot(right(t)),13.5)+.044*sin(t*3+i)+.022*sin(5.9*t+i*3)
 y=-atan2(v.x,v.y)
 p=atan2(v.z,math.hypot(v.x,v.y))+.014*sin(t*4.3+i)
 return loc(i,t),Euler((p,0,y),'XYZ').to_matrix() @ Matrix.Rotation(bank,3,'Y')
def mount(i,t,local):
 a,r=pose(i,t);return a+r@Vector(local)
def rigkey(o,t):
 o.location,R=pose(int(o['racer']),t)
 o.rotation_mode='QUATERNION';o.rotation_quaternion=R.to_quaternion()
 for p in ('location','rotation_quaternion'):o.keyframe_insert(data_path=p,frame=fr(t))
