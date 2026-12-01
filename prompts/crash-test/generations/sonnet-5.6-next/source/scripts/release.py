"""Destruction choreography: which part breaks off, when (in VIDEO time) and with what velocity."""
import math, zlib
import numpy as np

from common import *
import motion as MO

PI = math.pi

# engine-bay centres used for radial bursts (vehicle frame)
EC = dict(sedan=np.array((1.55, 0.0, 0.42)), truck=np.array((2.05, 0.0, 0.86)))


def G(t0, t1, spd, up=(0.0, 0.0), mode="radial", bias=(0, 0, 0), vec=(0, 0, 0), spin=(3, 12), centre=None, spread=0.25, stagger=None):
    return dict(t=(t0, t1), spd=spd, up=up, mode=mode, bias=bias, vec=vec, spin=spin, centre=centre, spread=spread, stagger=stagger)


SEDAN = {
    # --- the nose goes first
    "bumper_f": G(10.05, 10.24, (2.6, 6.5), (0.4, 2.6), bias=(-0.4, 0, 0.1), centre=(1.75, 0, 0.35), spin=(4, 18)),
    "splitter": G(10.05, 10.13, (3.0, 6.0), (0.1, 1.2), bias=(-0.5, 0, 0), centre=(1.8, 0, 0.2)),
    "grille": G(10.06, 10.20, (2.0, 5.5), (1.2, 4.2), bias=(-0.3, 0, 0.3), centre=(1.8, 0, 0.45), spin=(5, 20)),
    "intake": G(10.07, 10.2, (2.0, 5.0), (0.3, 2.0), bias=(-0.5, 0, 0), centre=(1.8, 0, 0.3)),
    "vent": G(10.07, 10.2, (2.5, 6.0), (0.3, 2.0), bias=(-0.4, 0, 0), centre=(1.8, 0, 0.3)),
    "hood": G(10.28, 10.29, (0, 0), mode="fixed", vec=(-3.1, 0.35, 9.0), spin=(0, 0), spread=0.0),
    "mirror_l": G(10.55, 10.6, (0, 0), mode="fixed", vec=(-1.0, 2.8, 2.2), spin=(8, 14)),
    "wiper": None,
    "cowl": None,
    "fender_f_r": G(10.34, 10.36, (0, 0), mode="fixed", vec=(-10.5, -2.2, 2.5), spin=(2.5, 3.5)),
    "fender_f_l": G(11.9, 11.92, (0, 0), mode="fixed", vec=(-0.7, 2.3, 2.0), spin=(3, 5)),
    "exhaust": None,
    # --- cooling pack
    "condenser": G(10.28, 10.55, (2.6, 4.8), (0.6, 2.6), bias=(-0.6, 0, 0), centre=(1.85, 0, 0.40), spin=(3, 10)),
    "radiator": G(10.50, 10.52, (3.0, 3.6), (2.6, 3.4), bias=(-0.45, 0, 0), centre=(2.0, 0, 0.42), spin=(2, 5), spread=0.08),
    "rad_tank": G(10.55, 10.8, (3.0, 5.0), (1.5, 3.5), bias=(-0.5, 0, 0), centre=(1.95, 0, 0.45)),
    "rad_frame": G(10.55, 10.9, (2.0, 4.0), (1.0, 3.5), bias=(-0.4, 0, 0), centre=(1.95, 0, 0.45)),
    "radcap": G(10.5, 10.55, (1.0, 2.0), (6.0, 7.5), centre=(1.9, 0, 0.4), spin=(15, 30)),
    "radsupport": G(10.6, 11.1, (1.2, 3.0), (0.8, 2.8), centre=(1.8, 0, 0.45)),
    "crashbar": G(10.30, 10.32, (0, 0), mode="fixed", vec=(0.1, 0.2, 9.4), spin=(3, 5)),
    "reservoir": G(10.6, 11.0, (2.0, 3.6), (1.4, 3.0), bias=(-0.3, 0, 0), centre=(1.7, 0, 0.45)),
    "fanshroud": G(10.75, 11.05, (1.8, 3.4), (0.8, 2.8), bias=(-0.15, 0, 0), centre=(1.85, 0, 0.47)),
    "fanring": G(10.9, 11.25, (2.5, 4.6), (0.5, 2.6), mode="fan", spin=(8, 20)),
    "fanblade": G(10.95, 11.5, (3.0, 6.8), (0.5, 2.6), mode="fan", spin=(18, 45)),
    "fanhub": G(11.2, 11.45, (1.6, 2.6), (2.0, 3.2), bias=(-0.2, 0, 0), centre=(1.7, 0, 0.4), spin=(6, 14)),
    "hose": G(10.9, 12.2, (1.4, 3.6), (0.9, 3.2), centre=(1.6, 0, 0.5), spin=(4, 16)),
    "clamp": G(10.85, 12.0, (3.0, 6.5), (1.0, 4.0), centre=(1.65, 0, 0.5), spin=(15, 40)),
    "airbox": G(10.8, 11.35, (2.0, 3.6), (2.0, 3.8), centre=(1.6, 0.1, 0.4), spin=(3, 9)),
    "airfilter": G(11.15, 11.3, (1.4, 2.2), (3.8, 4.4), centre=(1.6, 0.1, 0.4), spin=(5, 10)),
    "duct": G(10.95, 11.6, (1.4, 3.0), (2.0, 4.0), centre=(1.6, -0.05, 0.4), spin=(4, 12)),
    # --- accessory drive
    "belt": G(11.35, 11.7, (2.6, 5.6), (0.7, 2.8), bias=(0.25, 0, 0), centre=(1.72, 0, 0.5), spin=(10, 30)),
    "pulley": G(11.45, 12.35, (2.4, 5.0), (1.2, 3.8), bias=(0.2, 0, 0), centre=(1.68, 0, 0.45), spin=(20, 45)),
    "accessory": G(11.7, 12.6, (1.7, 3.5), (1.2, 3.0), centre=(1.58, 0, 0.45), spin=(3, 11)),
    "bracket": G(11.5, 12.4, (1.5, 3.2), (1.0, 3.0), centre=(1.6, 0, 0.45)),
    "battery": G(11.9, 12.1, (2.4, 2.9), (2.1, 2.6), centre=(1.45, -0.15, 0.4), spin=(3, 6)),
    "tray": None,
    "fusebox": G(11.8, 12.5, (2.0, 3.4), (1.6, 3.0), centre=(1.5, -0.2, 0.4)),
    "booster": G(12.9, 13.0, (0.8, 1.2), (2.2, 2.8), centre=(1.3, 0.15, 0.4), spin=(2, 5)),
    "wire": G(11.0, 13.0, (0.7, 1.9), (0.2, 0.9), centre=(1.55, 0, 0.45), spin=(3, 10)),
    "strutbrace": G(10.29, 10.30, (0, 0), mode="fixed", vec=(-9.5, 4.2, 7.0), spin=(3, 5)),
    "dipstick": G(11.3, 11.6, (0.6, 1.4), (4.5, 6.0), centre=(1.5, 0, 0.4)),
    # --- top end: ignition, covers, intake
    "oilcap": G(12.05, 12.1, (1.0, 1.8), (5.6, 6.4), centre=(1.6, 0, 0.4), spin=(15, 30)),
    "coil": G(12.15, 12.75, (2.6, 4.6), (0.9, 2.6), mode="bank", spin=(5, 18)),
    "plug": G(12.5, 13.2, (2.8, 5.0), (0.6, 2.2), mode="bank", spin=(10, 28)),
    "cover": G(12.30, 12.62, (3.0, 3.5), (0.9, 1.3), mode="bank", spin=(3, 5), spread=0.06),
    "intake_": None,
    "plenum": None,
    "throttle": G(12.55, 12.7, (2.4, 3.2), (1.6, 2.6), bias=(0.5, 0, 0.3), centre=(1.55, 0, 0.55), spin=(4, 9)),
    "runner": G(12.75, 13.3, (2.0, 3.8), (1.8, 3.4), centre=(1.56, 0, 0.45), spin=(3, 10)),
    "fuelrail": G(12.7, 13.0, (2.4, 3.2), (1.8, 2.8), mode="bank", spin=(2, 6)),
    "injector": G(12.8, 13.5, (2.4, 5.0), (0.9, 3.0), mode="bank", spin=(8, 24)),
    "valley": G(13.4, 13.5, (0.4, 0.8), (3.0, 3.6), centre=(1.55, 0, 0.3), spin=(3, 6)),
    "intake_plenum": None,
    # --- exhaust and front cover
    "header": G(12.95, 13.75, (2.0, 3.8), (0.7, 2.4), mode="side", spin=(2, 9)),
    "collector": G(13.2, 13.6, (1.5, 2.4), (0.4, 1.4), mode="side", spin=(2, 5)),
    "timing": G(12.9, 13.0, (2.4, 2.8), (1.6, 2.2), bias=(0.8, 0.35, 0.3), centre=(1.55, 0, 0.45), spin=(3, 6)),
    "sprocket": G(13.2, 13.4, (2.0, 2.8), (1.4, 2.4), bias=(0.7, -0.4, 0.2), centre=(1.55, 0, 0.45), spin=(15, 30)),
    "chain": G(13.2, 13.5, (1.8, 3.2), (1.4, 3.0), bias=(0.6, 0, 0.2), centre=(1.55, 0, 0.45), spin=(8, 20)),
    "freezeplug": G(13.6, 14.4, (3.4, 6.0), (0.4, 2.0), mode="side", spin=(15, 35)),
    "mount": G(13.8, 14.2, (1.5, 2.6), (0.6, 1.6), mode="side"),
    "oilfilter": G(12.6, 12.9, (1.8, 2.6), (1.0, 2.2), mode="side", spin=(6, 14)),
    "oilpan": G(14.1, 14.3, (1.4, 2.0), (0.2, 0.6), bias=(0.4, -0.8, -0.2), centre=(1.55, 0, 0.45), spin=(2, 4)),
    # --- the long block comes apart
    "head": G(13.35, 13.75, (2.3, 3.0), (0.8, 1.5), mode="bank", spin=(2.0, 4.5), spread=0.1),
    "cam": G(13.9, 14.35, (2.6, 3.6), (0.8, 2.0), mode="bank", spin=(10, 18), spread=0.12),
    "valve": G(14.0, 14.9, (2.2, 5.0), (0.4, 2.4), mode="bank", spin=(6, 22), spread=0.35),
    "vspring": G(13.95, 14.9, (2.6, 5.4), (0.6, 2.8), mode="bank", spin=(8, 28), spread=0.35),
    "block": G(13.75, 14.35, (1.7, 3.1), (0.5, 1.9), bias=(0, 0, 0.25), centre=(1.56, 0, 0.42), spin=(2, 8)),
    "piston": G(14.15, 15.05, (2.5, 3.6), (0.8, 2.2), mode="bank", spin=(2.5, 9), spread=0.2),
    "wristpin": G(14.5, 15.3, (2.0, 3.6), (0.6, 2.2), mode="bank", spin=(8, 24), spread=0.35),
    "rod": G(14.35, 15.25, (1.7, 3.0), (0.9, 2.3), mode="bank", spin=(3, 11), spread=0.3),
    "maincap": G(14.3, 14.9, (0.9, 2.0), (0.2, 1.0), bias=(0, 0, -0.2), centre=(1.56, 0, 0.45), spin=(3, 10)),
    "crank": G(14.55, 14.6, (0, 0), mode="fixed", vec=(0.5, -0.9, 2.7), spin=(2.5, 4)),
    "flywheel": G(14.0, 14.1, (1.8, 2.2), (1.2, 1.8), bias=(-0.8, 0.5, 0.1), centre=(1.5, 0, 0.42), spin=(5, 9)),
}

TRUCK = {
    "bumper_f": G(23.02, 23.2, (2.2, 5.5), (0.4, 2.8), bias=(-0.5, 0, 0), centre=(2.7, 0, 0.55), spin=(2, 10)),
    "grille": G(23.04, 23.35, (2.4, 6.0), (1.0, 4.4), bias=(-0.45, 0, 0.2), centre=(2.7, 0, 0.9), spin=(4, 18)),
    "nose": G(23.08, 23.45, (2.0, 5.0), (1.0, 3.6), bias=(-0.5, 0, 0.2), centre=(2.6, 0, 0.9), spin=(3, 12)),
    "hood": G(23.27, 23.28, (0, 0), mode="fixed", vec=(-4.2, 1.9, 9.2), spin=(0, 0), spread=0.0),
    "wiper": None,
    "cowl": None,
    "mirror_r": G(23.14, 23.16, (0, 0), mode="fixed", vec=(-7.0, -0.8, 2.6), spin=(4, 7)),
    "fender_f_r": G(23.20, 23.22, (0, 0), mode="fixed", vec=(-3.6, -2.5, 8.8), spin=(2.0, 3.0)),
    "fender_f_l": G(24.9, 24.92, (0, 0), mode="fixed", vec=(-0.9, 2.4, 2.1), spin=(2.5, 4)),
    # cooling stack
    "condenser": G(23.3, 23.6, (2.6, 4.6), (0.6, 2.4), bias=(-0.7, 0, 0), centre=(2.7, 0, 0.9), spin=(2, 8)),
    "intercooler": G(23.62, 23.65, (3.0, 3.6), (2.0, 2.8), bias=(-0.5, 0, 0), centre=(2.75, 0, 0.80), spin=(2, 4), spread=0.08),
    "intercooler_tank": G(23.7, 23.9, (3.4, 5.0), (1.2, 3.0), bias=(-0.5, 0, 0), centre=(2.7, 0, 0.85)),
    "radiator": G(23.95, 23.98, (2.6, 3.1), (2.8, 3.4), bias=(-0.55, 0, 0), centre=(2.66, 0, 0.75), spin=(1.8, 3.5), spread=0.08),
    "rad_tank": G(24.05, 24.3, (2.8, 4.4), (1.4, 3.4), bias=(-0.45, 0, 0), centre=(2.5, 0, 0.9)),
    "rad_frame": G(24.1, 24.4, (2.0, 4.0), (1.2, 3.2), bias=(-0.4, 0, 0), centre=(2.5, 0, 0.9)),
    "radcap": G(23.95, 24.0, (1.0, 2.0), (6.0, 7.5), centre=(2.5, 0, 0.9), spin=(15, 30)),
    "radsupport": G(23.8, 24.5, (1.2, 3.0), (0.8, 2.8), centre=(2.4, 0, 0.95)),
    "crashbar": G(23.15, 23.25, (2.2, 2.8), (2.2, 2.8), bias=(-0.8, -0.2, 0.2), centre=(2.7, 0, 0.8), spin=(2, 4)),
    "reservoir": G(24.2, 24.6, (2.0, 3.6), (1.6, 3.2), bias=(-0.3, 0, 0), centre=(2.2, 0, 0.9)),
    "fanshroud": G(24.25, 24.6, (1.8, 3.4), (0.8, 2.8), centre=(2.3, 0, 0.98), spin=(2, 8)),
    "fanblade": G(24.45, 25.05, (3.0, 6.2), (0.6, 2.8), mode="fan", spin=(15, 38)),
    "fanhub": G(24.75, 25.0, (1.6, 2.6), (2.0, 3.4), bias=(0.2, 0, 0), centre=(2.3, 0, 0.9), spin=(5, 12)),
    "hose": G(24.4, 25.8, (1.2, 3.4), (1.0, 3.2), centre=(2.1, 0, 0.95), spin=(3, 14)),
    "clamp": G(24.4, 25.8, (3.0, 6.0), (1.0, 4.0), centre=(2.1, 0, 0.95), spin=(12, 36)),
    "chargepipe": G(24.5, 25.2, (2.2, 3.8), (1.2, 3.4), centre=(2.1, 0, 0.90), spin=(2, 8)),
    "airbox": G(24.35, 24.4, (0, 0), mode="fixed", vec=(4.6, -1.5, 5.2), spin=(3, 5), spread=0.05),
    "airfilter": G(24.5, 24.55, (0, 0), mode="fixed", vec=(3.2, -0.6, 6.4), spin=(5, 8), spread=0.05),
    "duct": G(24.45, 24.75, (3.4, 4.8), (3.2, 4.4), bias=(1.0, -0.2, 0.8), centre=(2.0, -0.2, 0.9), spin=(3, 9)),
    # the turbo tears itself apart in front of the camera
    "turbo_bell": G(25.30, 25.33, (0, 0), mode="fixed", vec=(4.2, -3.0, 3.4), spin=(5, 8), spread=0.05),
    "turbo_comp": G(25.50, 25.85, (3.4, 4.8), (1.2, 2.6), mode="turbo", spin=(4, 9), spread=0.1),
    "turbo_wheel": G(25.70, 26.10, (2.4, 3.4), (2.2, 3.0), mode="turbowheel", spin=(34, 54), spread=0.08),
    "turbo_core": G(25.92, 26.30, (2.6, 3.6), (1.8, 2.8), mode="turbo", spin=(4, 10)),
    "turbo_turb": G(26.02, 26.45, (2.8, 3.8), (1.4, 2.4), mode="turbo", spin=(3, 8)),
    "downpipe": G(26.3, 26.7, (1.4, 2.2), (0.8, 1.8), centre=(2.0, 0, 0.9), spin=(1.5, 4)),
    "exmanifold": G(26.2, 26.75, (1.8, 2.8), (1.0, 2.2), mode="sidefix", vec=(0, -1, 0.35), spin=(1.5, 5)),
    # accessories
    "belt": G(25.0, 25.35, (2.6, 5.4), (0.8, 2.8), bias=(0.4, 0, 0), centre=(2.3, 0, 0.95), spin=(10, 28)),
    "pulley": G(25.1, 26.0, (2.2, 4.6), (1.2, 3.6), bias=(0.45, 0, 0), centre=(2.25, 0, 0.9), spin=(18, 40)),
    "accessory": G(25.6, 26.8, (1.6, 3.2), (1.2, 2.8), centre=(2.05, 0, 0.9), spin=(2, 9)),
    "bracket": G(25.8, 26.5, (1.5, 3.0), (1.4, 3.2), centre=(2.0, 0, 0.9)),
    "battery": G(23.10, 23.30, (5.6, 6.6), (3.4, 4.6), bias=(-1.3, -0.2, 0.7), centre=(2.1, -0.1, 0.8), spin=(2, 5)),
    "tray": None,
    "fusebox": G(25.3, 26.0, (2.0, 3.2), (1.8, 3.0), centre=(2.0, 0, 0.85)),
    "booster": G(26.7, 26.8, (0.8, 1.2), (2.4, 3.0), centre=(1.8, 0.1, 0.9), spin=(2, 4)),
    "wire": G(24.7, 26.6, (1.2, 3.2), (1.4, 3.6), centre=(2.05, 0, 0.95), spin=(3, 12)),
    "dipstick": G(25.6, 25.9, (0.6, 1.4), (4.4, 6.0), centre=(2.05, 0, 0.9)),
    "oilcap": G(26.4, 26.45, (1.0, 1.8), (5.2, 6.0), centre=(2.05, 0, 0.9), spin=(15, 30)),
    # fuel system and air intake
    "injline": G(26.5, 27.15, (2.0, 3.8), (2.0, 3.8), centre=(2.05, -0.02, 1.0), spin=(4, 14)),
    "fuelpipe": G(26.4, 26.9, (1.8, 3.2), (1.6, 3.2), centre=(2.05, 0, 0.95)),
    "fuelrail": G(26.85, 26.9, (0, 0), mode="fixed", vec=(-0.3, 2.3, 3.0), spin=(3, 5)),
    "fuelfilter": G(26.2, 26.7, (1.8, 3.0), (1.4, 2.8), centre=(2.0, 0.05, 0.9)),
    "intake_elbow": G(26.3, 26.35, (0, 0), mode="fixed", vec=(1.0, 1.9, 2.9), spin=(3, 6)),
    "intake": G(26.75, 26.85, (0, 0), mode="fixed", vec=(0.1, 2.7, 1.9), spin=(2, 4)),
    "injclamp": G(26.9, 27.3, (1.6, 2.8), (2.4, 3.8), centre=(2.05, -0.02, 1.0), spin=(8, 20)),
    "injector": G(27.05, 27.7, (1.0, 2.2), (3.2, 4.6), centre=(2.05, -0.05, 0.9), spin=(3, 12)),
    "cover": G(27.15, 27.2, (0, 0), mode="fixed", vec=(-0.5, -1.2, 4.2), spin=(2.5, 4)),
    # top end
    "rockerarm": G(27.35, 28.1, (1.6, 3.4), (2.0, 4.2), centre=(2.05, 0, 0.95), spin=(6, 18)),
    "pushrod": G(27.5, 28.2, (1.4, 3.0), (2.2, 4.0), centre=(2.05, -0.1, 0.9), spin=(3, 10)),
    "vspring": G(27.4, 28.2, (2.2, 4.8), (1.6, 3.8), centre=(2.05, 0, 0.95), spin=(10, 30)),
    "valve": G(27.7, 28.5, (1.8, 4.0), (1.4, 3.4), centre=(2.05, 0, 0.9), spin=(6, 20)),
    "head": G(27.45, 27.7, (1.2, 1.8), (2.4, 3.0), centre=(2.05, 0, 0.7), spin=(1.2, 3), spread=0.12),
    "gasket": G(27.65, 27.85, (1.0, 1.6), (2.0, 2.8), centre=(2.05, 0, 0.7), spin=(2, 6)),
    "timing": G(26.8, 26.9, (2.6, 3.0), (1.2, 1.8), bias=(1.0, -0.4, 0.2), centre=(2.05, 0, 0.85), spin=(2, 4)),
    "gear": G(27.0, 27.4, (2.0, 3.2), (1.4, 2.6), bias=(0.9, 0, 0.2), centre=(2.1, 0, 0.85), spin=(8, 22)),
    # the block lets go and the rotating assembly spills
    "block": G(27.85, 28.4, (1.6, 3.0), (0.6, 2.2), bias=(0, 0, 0.2), centre=(2.05, 0, 0.82), spin=(1.5, 6)),
    "freezeplug": G(27.8, 28.2, (3.2, 5.6), (0.4, 2.0), mode="sidefix", vec=(0, 1, 0.2), spin=(15, 35)),
    "mount": G(27.9, 28.2, (1.4, 2.2), (0.6, 1.4), centre=(2.0, 0, 0.8)),
    "piston": G(28.1, 28.75, (2.2, 3.4), (2.4, 3.8), bias=(0, 0, 1.2), centre=(2.05, 0, 0.9), spin=(2.5, 8), spread=0.3),
    "wristpin": G(28.35, 28.95, (2.0, 3.4), (1.6, 3.0), centre=(2.05, 0, 0.8), spin=(8, 22)),
    "rod": G(28.25, 28.85, (1.6, 2.8), (1.8, 3.2), bias=(0, 0, 0.7), centre=(2.05, 0, 0.85), spin=(3, 10), spread=0.35),
    "cam": G(28.15, 28.2, (0, 0), mode="fixed", vec=(0.3, 2.5, 2.6), spin=(5, 8)),
    "tappet": G(28.3, 28.8, (1.6, 3.0), (1.4, 2.8), bias=(0, 1.0, 0), centre=(2.05, 0, 0.8), spin=(8, 20)),
    "maincap": G(28.2, 28.7, (1.0, 2.0), (0.2, 1.0), centre=(2.05, 0, 0.95), spin=(3, 10)),
    "crank": G(28.45, 28.5, (0, 0), mode="fixed", vec=(0.3, -1.5, 2.5), spin=(1.6, 2.6)),
    "oilpan": G(28.3, 28.45, (1.2, 1.8), (0.2, 0.5), bias=(0.5, -0.7, -0.2), centre=(2.05, 0, 0.9), spin=(1.5, 3)),
    "flywheel": G(28.0, 28.1, (1.7, 2.1), (1.4, 2.0), bias=(-0.6, -0.9, 0.1), centre=(2.05, 0, 0.8), spin=(4, 7)),
    "oilfilter": G(27.0, 27.4, (1.8, 2.6), (1.0, 2.0), mode="sidefix", vec=(0, -1, 0.3), spin=(5, 12)),
}

# engine "intake" group names clash with the sedan's lower grille group, so they are resolved by kind
SEDAN_ENGINE_ONLY = {"intake": G(12.62, 12.66, (0, 0), mode="fixed", vec=(-1.1, 0.35, 3.9), spin=(2.5, 4), spread=0.04)}

# where each windscreen is struck from inside, and how far around that point the glass actually leaves the frame
WS_HIT = dict(sedan=np.array((0.88, 0.12, 1.03)), truck=np.array((1.36, 0.1, 1.58)))
WS_BURST = dict(sedan=0.30, truck=0.34)

# panel/plastic groups whose trim pieces travel with the panel
FOLLOW = {"sedan": ("hood", "fender_f_l", "fender_f_r", "mirror_l"), "truck": ("hood", "fender_f_l", "fender_f_r", "mirror_r")}

WHEEL_OFF = {
    "sedan": dict(hub="fl", t=10.58, vec=(-3.4, 2.1, 1.7), spin_axis=(0, 1, 0), spin=-11.0, susp=(), t_susp=(10.9, 12.0)),
    "truck": dict(hub="fr", t=24.15, vec=(-4.3, -0.75, 1.1), spin_axis=(0, 1, 0), spin=-10.4, susp=(), t_susp=(24.6, 25.6)),
}




# ======================================================================================================
# The slow motion is laid out as an exploded view. Each engine part is given the spot it should have
# reached at a reference time late in the slow motion; sim.prepare() works out the launch velocity that
# gets it there under gravity. Parts open out from where they sat, so neighbours do not cross, and flat
# parts turn to face the camera (which looks across the engine from the -y side) so they read as shapes
# rather than as edge-on slivers. From there on it is all rigid-body physics.
# ======================================================================================================
REF = dict(sedan=15.35, truck=28.45)
TURBO_REF = 26.35


def T(t0, t1, at, S=(1.0, 1.0, 1.0), face=None, tumble=(0.2, 1.1), jit=0.025, turn=False, ref=None):
    """at: where the centre of the group should be at the reference time (vehicle frame).
    S: how far the members spread about that centre. face: (axis, degrees) turned by then.
    turn: rotate the group's layout together with its parts (for clusters lying across the car)."""
    return dict(t=(t0, t1), mode="target", at=at, S=S, face=face, tumble=tumble, jit=jit, turn=turn, ref=ref)


SEDAN_X = {
    # cooling pack: up and out, turned so that cores and shrouds show their faces
    "condenser": T(10.35, 10.55, (2.22, 0.05, 1.95), (1, 2.1, 1.3), face=("z", -62)),
    "radiator": T(10.42, 10.48, (2.18, 0.65, 1.50), (1, 1.0, 1.0), face=("z", -45), tumble=(0.1, 0.3)),
    "rad_tank": T(10.50, 10.70, (2.22, 0.0, 0.98), (1, 2.5, 1.0), tumble=(0.4, 1.4)),
    "radcap": T(10.36, 10.37, (2.05, -0.75, 1.98), tumble=(5, 9)),
    "radsupport": T(10.55, 10.95, (2.18, 0.0, 0.86), (1, 1.8, 1.45), tumble=(0.4, 1.4)),
    "reservoir": T(10.60, 10.95, (1.80, -1.02, 1.10), (1.3, 1.2, 1.3)),
    "fanshroud": T(10.72, 10.95, (2.20, 0.20, 1.12), (1, 2.3, 1.7), face=("z", -50), turn=True),
    "fanhub": T(10.85, 10.95, (2.22, 0.70, 1.78), face=("z", -55)),
    "fanblade": T(10.90, 11.15, (2.16, 0.80, 1.20), (1, 2.3, 2.3), face=("z", -55), tumble=(1.0, 3.5), turn=True),
    "fanring": T(10.90, 11.15, (2.16, 0.70, 1.25), (1, 2.2, 2.2), face=("z", -55), turn=True),
    # air side
    "airbox": T(10.80, 11.05, (1.95, 1.05, 1.62), (1.2, 1.5, 1.8), tumble=(0.8, 2.0)),
    "airfilter": T(11.00, 11.10, (1.62, 0.95, 2.02), face=("x", 50)),
    "duct": T(10.95, 11.30, (2.02, 0.45, 2.10), (1.5, 1.7, 1.6)),
    # accessory drive: belts and pulleys fan out in front of the engine, face on
    "belt": T(11.15, 11.45, (2.18, -0.62, 1.02), (1, 1.9, 1.9), face=("z", -76), turn=True, tumble=(0.2, 0.9)),
    "pulley": T(11.30, 11.80, (2.12, -0.72, 1.36), (1, 1.75, 2.1), face=("z", -72), turn=True, tumble=(0.2, 1.0)),
    "accessory": T(11.35, 11.90, (1.98, -0.92, 0.88), (1.5, 1.9, 1.6), face=("z", -35)),
    "bracket": T(11.40, 12.00, (1.92, -0.50, 0.66), (2.0, 1.7, 1.7)),
    "hose": T(11.20, 12.80, (1.45, 0.0, 1.10), (1.9, 2.5, 1.9), tumble=(0.8, 2.6)),
    "clamp": T(11.20, 12.60, (1.45, 0.0, 1.16), (1.8, 2.6, 2.2), tumble=(4, 12)),
    "battery": T(11.55, 11.65, (0.70, -1.06, 1.28), face=("z", 35)),
    "fusebox": T(11.70, 12.20, (1.00, -1.14, 0.56), (2.0, 1.2, 2.0)),
    # top end: the covers lead, then the intake rips off
    "cover": T(11.85, 11.90, (1.55, 0.0, 1.76), face=("x", 55), tumble=(0.15, 0.45)),
    "coil": T(11.95, 12.30, (1.45, 0.00, 1.34), (2.6, 2.4, 1.0), tumble=(1.0, 3.5)),
    "plug": T(12.20, 12.80, (1.42, 0.0, 1.28), (2.9, 3.0, 1.0), tumble=(3, 9)),
    "intake": T(12.30, 12.34, (1.42, -0.05, 2.46), face=("x", 38), tumble=(0.15, 0.4)),
    "throttle": T(12.35, 12.45, (2.30, -0.18, 2.20), face=("z", -40)),
    "runner": T(12.45, 12.80, (1.48, 0.10, 2.27), (2.35, 8.0, 1.0), face=("z", -68), tumble=(0.2, 0.8)),
    "fuelrail": T(12.50, 12.70, (1.45, 0.00, 1.42), (1.0, 3.8, 1.0), tumble=(0.4, 1.2)),
    "injector": T(12.55, 13.10, (1.45, 0.00, 1.40), (2.6, 4.2, 1.0), tumble=(2, 6)),
    "valley": T(12.95, 13.05, (1.20, 0.55, 1.40), face=("x", 45)),
    # exhaust side
    "header": T(12.35, 12.95, (1.34, 0.00, 1.10), (2.3, 2.7, 1.5), tumble=(0.4, 1.6)),
    "collector": T(12.70, 13.00, (1.16, 0.00, 1.18), (1.00, 3.70, 1.00)),
    # the long block opens up
    "head": T(12.90, 13.02, (1.45, 0.0, 1.18), (2.4, 2.6, 1.0), tumble=(0.3, 0.9)),
    "cam": T(13.10, 13.25, (1.45, 0.0, 1.46), (1.7, 2.7, 1.0), tumble=(0.5, 1.5)),
    "valve": T(13.15, 13.75, (1.45, 0.0, 1.32), (2.4, 3.2, 2.0), tumble=(3, 8), jit=0.07),
    "vspring": T(13.15, 13.75, (1.45, 0.0, 1.40), (2.4, 3.2, 2.0), tumble=(3, 8), jit=0.07),
    "timing": T(12.75, 12.80, (2.20, -0.38, 1.60), face=("z", -68), tumble=(0.15, 0.4)),
    "sprocket": T(13.05, 13.20, (2.20, -0.88, 0.55), face=("z", -70)),
    "chain": T(13.05, 13.25, (2.12, -0.74, 0.62), (1, 2.3, 2.3), face=("z", -70), turn=True),
    "block": T(13.30, 13.55, (1.62, 0.05, 0.82), (2.10, 2.80, 1.75), tumble=(0.5, 2.0)),
    "maincap": T(13.55, 13.90, (1.45, -0.50, 0.48), (2.1, 1.0, 1.0), tumble=(1.0, 3.0)),
    "crank": T(13.50, 13.56, (1.52, -0.92, 0.72), tumble=(0.5, 0.9)),
    "flywheel": T(13.40, 13.50, (1.02, -1.14, 0.98), face=("z", -78), tumble=(0.2, 0.7)),
    "oilpan": T(13.45, 13.55, (1.66, -0.55, 0.34), tumble=(0.4, 1.0)),
}

TRUCK_X = {
    "condenser": T(23.30, 23.45, (2.68, 0.0, 2.34), (1.00, 2.60, 1.00), face=("z", -55)),
    "intercooler": T(23.48, 23.48, (2.64, 0.70, 1.72), face=("z", -42), tumble=(0.1, 0.3)),
    "intercooler_tank": T(23.55, 23.70, (2.68, 0.0, 1.02), (1, 1.9, 1.0), tumble=(0.3, 1.0)),
    "radiator": T(23.64, 23.64, (2.52, 0.78, 2.30), face=("z", -38), tumble=(0.1, 0.3)),
    "rad_tank": T(23.70, 23.90, (2.60, 0.0, 1.12), (1, 1.75, 1.0), tumble=(0.4, 1.2)),
    "radcap": T(23.54, 23.56, (2.55, -0.80, 2.70), tumble=(5, 9)),
    "radsupport": T(23.50, 24.00, (2.66, 0.0, 1.50), (1, 1.65, 1.35), tumble=(0.3, 1.2)),
    "crashbar": T(23.15, 23.25, (2.60, 0.30, 2.74), tumble=(0.5, 0.9)),
    "reservoir": T(23.90, 24.25, (1.45, 0.35, 2.58), (1.5, 1.6, 1.0)),
    "fanhub": T(24.00, 24.06, (2.60, -0.62, 2.28), (1, 1, 1), face=("z", -66), tumble=(0.15, 0.4)),
    "fanshroud": T(23.95, 24.20, (2.68, 0.10, 1.50), (1, 1.9, 1.75), face=("z", -50), turn=True, tumble=(0.3, 1.2)),
    "belt": T(24.00, 24.25, (2.62, -0.72, 1.45), (1, 1.7, 1.7), face=("z", -74), turn=True, tumble=(0.2, 0.9)),
    "pulley": T(24.05, 24.45, (2.56, -0.86, 1.52), (1, 2.0, 1.8), face=("z", -70), turn=True, tumble=(0.2, 1.0)),
    "accessory": T(24.40, 25.10, (2.20, 0.60, 1.62), (1.6, 1.6, 1.6), face=("z", -30)),
    "chargepipe": T(23.95, 24.30, (2.54, 0.10, 1.85), (1.3, 1.9, 1.7), tumble=(0.6, 2.0)),
    "hose": T(24.10, 25.20, (2.35, 0.20, 1.90), (1.4, 2.1, 1.6), tumble=(0.8, 2.4)),
    "clamp": T(24.10, 25.10, (2.45, 0.10, 1.75), (1.5, 2.4, 1.9), tumble=(4, 10)),
    "airbox": T(24.06, 24.10, (2.92, 0.50, 2.66), tumble=(1.0, 1.8)),
    "airfilter": T(24.20, 24.25, (1.40, 0.40, 2.66), face=("x", 50)),
    "duct": T(24.10, 24.30, (2.78, -0.32, 2.66), (1.5, 1.5, 1.6)),
    "downpipe": T(24.56, 24.58, (1.22, -0.72, 1.20), (1.8, 1.0, 1.4), tumble=(0.3, 0.8), ref=TURBO_REF),
    "exmanifold": T(26.30, 26.42, (1.42, -0.80, 1.14), (1.9, 1.0, 1.0), tumble=(0.3, 1.0)),
    "cover": T(26.22, 26.24, (1.50, -0.05, 2.44), face=("x", 52), tumble=(0.15, 0.4)),
    "injector": T(26.30, 26.55, (2.02, -0.24, 2.46), (2.15, 2.0, 1.0), tumble=(0.3, 1.4)),
    "injline": T(26.28, 26.50, (2.02, 0.22, 2.56), (1.8, 1.6, 1.0), tumble=(0.6, 2.0)),
    "injclamp": T(26.35, 26.60, (2.02, -0.05, 2.30), (2.3, 1.0, 1.0), tumble=(3, 8)),
    "fuelrail": T(26.35, 26.40, (2.10, 0.80, 2.28), tumble=(0.4, 0.9)),
    "fuelpipe": T(26.35, 26.70, (2.20, 0.72, 1.90), (1.4, 1.5, 1.4)),
    "fuelfilter": T(26.20, 26.50, (1.32, 0.80, 1.80), (1.8, 1.4, 1.2)),
    "intake_elbow": T(26.30, 26.35, (2.55, 0.60, 2.04), tumble=(1.0, 2.0)),
    "intake": T(26.40, 26.46, (2.00, 0.88, 1.70), tumble=(0.3, 0.8)),
    "head": T(26.38, 26.46, (2.00, 0.24, 2.28), (2.3, 1.0, 1.0), tumble=(0.25, 0.7)),
    "gasket": T(26.50, 26.65, (2.02, -0.05, 1.94), (2.4, 1.0, 1.0), face=("x", 55)),
    "rockerarm": T(26.55, 27.00, (2.00, 0.04, 2.16), (2.0, 5.0, 1.6), tumble=(2, 7), jit=0.08),
    "vspring": T(26.55, 27.00, (2.00, 0.04, 2.14), (2.1, 6.0, 1.6), tumble=(3, 8), jit=0.08),
    "valve": T(26.60, 27.05, (2.00, 0.04, 2.08), (2.1, 6.0, 1.4), tumble=(2, 6), jit=0.08),
    "pushrod": T(26.60, 27.00, (2.00, -0.22, 1.56), (2.1, 3.0, 1.2), tumble=(1, 4), jit=0.05),
    "tappet": T(26.85, 27.20, (2.00, 0.55, 1.20), (1.9, 2.0, 1.0), tumble=(3, 8)),
    "block": T(26.55, 26.80, (2.18, 0.10, 1.14), (2.3, 2.7, 1.65), tumble=(0.4, 1.6)),
    "cam": T(26.85, 26.90, (2.10, 0.78, 1.20), tumble=(0.5, 1.0)),
    "maincap": T(26.90, 27.20, (2.02, -0.55, 0.46), (1.9, 1.0, 1.0), tumble=(1.0, 2.6)),
    "crank": T(26.86, 26.90, (2.16, -0.98, 0.70), tumble=(0.35, 0.6)),
    "gear": T(26.80, 26.95, (2.70, -0.72, 0.98), (1, 2.0, 2.0), face=("z", -72), turn=True, tumble=(0.2, 0.8)),
    "timing": T(26.70, 26.76, (2.60, -0.30, 1.10), face=("z", -66), tumble=(0.15, 0.4)),
    "flywheel": T(26.90, 26.96, (1.80, -1.04, 1.46), face=("z", -78), tumble=(0.2, 0.6)),
    "oilpan": T(27.00, 27.08, (2.20, -0.55, 0.30), tumble=(0.3, 0.8)),
}

# one-off targets for single parts: name -> (release time, target, face, tumble, ref)
_TB = (1.98, -0.84, 1.46)                     # where the middle of the turbo is as the slow beat ends


def _turbo(x, dy=0.0, dz=0.0, spin=None):
    return dict(t=24.56, at=(x, _TB[1] + dy, _TB[2] + dz), face=None, tumble=(0.05, 0.25), ref=TURBO_REF, spin=spin)


ONE = {
    "sedan": {
        "v8_rad_core_r": dict(t=10.44, at=(2.24, -0.84, 1.30), face=("z", -72), tumble=(0.05, 0.2)),
        "v8_rad_core_l": dict(t=10.44, at=(2.14, 0.70, 1.48), face=("z", -40), tumble=(0.1, 0.4)),
        "v8_fanhub_r": dict(t=10.86, at=(2.34, -0.66, 1.44), face=("z", -74), tumble=(0.05, 0.15), spin=(5.0, 0, 0)),
        "v8_cover_r": dict(t=11.84, at=(0.84, -0.40, 2.04), face=("x", 62), tumble=(0.05, 0.25)),
        "v8_cover_l": dict(t=11.90, at=(2.06, 0.15, 2.12), face=("x", 40), tumble=(0.1, 0.3)),
        "v8_head_r_00": dict(t=12.95, at=(0.82, -0.62, 1.10), face=("x", 30), tumble=(0.2, 0.6)),
        "v8_head_r_01": dict(t=13.00, at=(2.14, -0.56, 0.86), face=("x", 30), tumble=(0.2, 0.6)),
        "v8_head_l_00": dict(t=12.98, at=(1.10, 0.66, 1.36), face=None, tumble=(0.3, 0.8)),
        "v8_head_l_01": dict(t=13.04, at=(2.00, 0.66, 1.48), face=None, tumble=(0.3, 0.8)),
    },
    "truck": {
        "dz_intercooler_core_r": dict(t=23.48, at=(2.66, -0.72, 1.20), face=("z", -68), tumble=(0.05, 0.2)),
        "dz_radiator_core_r": dict(t=23.64, at=(2.54, -0.30, 2.22), face=("z", -62), tumble=(0.05, 0.2)),
        "dz_fanhub": dict(t=24.02, at=(2.98, -0.58, 2.46), face=("z", -72), tumble=(0.04, 0.12), spin=(4.0, 0, 0)),
        # the turbo: leaves the manifold in one lump, then comes apart along its own shaft in front of the camera
        "dz_inletbell": _turbo(2.44),
        "dz_compwheel.001": _turbo(2.28, -0.04, 0.0, (34.0, 0, 0)),
        "dz_compvolute_0.001": _turbo(2.16, 0.12, -0.05),
        "dz_compvolute_1.001": _turbo(2.17, -0.12, -0.06),
        "dz_compvolute_2.001": _turbo(2.15, 0.0, 0.14),
        "dz_backplate": _turbo(2.00),
        "dz_chra": _turbo(1.89),
        "dz_wastegate": _turbo(2.00, -0.05, -0.27),
        "dz_turboshaft": _turbo(1.77, -0.02, 0.0, (28.0, 0, 0)),
        "dz_vband": _turbo(1.69),
        "dz_turbwheel.001": _turbo(1.60, -0.04, 0.0, (30.0, 0, 0)),
        "dz_turbvolute_0.001": _turbo(1.48, 0.02, -0.08),
        "dz_turbvolute_1.001": _turbo(1.47, 0.02, 0.10),
        "dz_turbooutlet": _turbo(1.30),
    },
}


def merges(veh, geom, centroids):
    """Small hardware that stays with its parent, which keeps the air readable: follower name -> host name."""
    m = {}
    names = sorted(geom)
    heads = [n for n in names if geom[n]["group"] == "head" and geom[n]["kind"] == "engine"]

    def nearest(c, hosts):
        return min(hosts, key=lambda h: float(np.linalg.norm(centroids[h] - c)))

    for n in names:
        g = geom[n]
        if g["kind"] != "engine":
            continue
        grp, c = g["group"], centroids[n]
        r = rng_for(n + "m")
        if veh == "sedan":
            if grp in ("fanblade", "fanring") and c[1] < 0 and "v8_fanhub_r" in geom:
                m[n] = "v8_fanhub_r"
            elif grp == "rad_frame":
                m[n] = "v8_rad_core_r" if c[1] < 0 else "v8_rad_core_l"
            elif grp in ("valve", "vspring") and r.random() < 0.80 and heads:
                m[n] = nearest(c, heads)
        else:
            if (grp == "fanblade" or n == "dz_fanclutch") and "dz_fanhub" in geom:
                m[n] = "dz_fanhub"
            elif grp == "rad_frame":
                m[n] = "dz_radiator_core_r" if c[1] < 0 else "dz_radiator_core_l"
            elif grp in ("valve", "vspring") and r.random() < 0.82 and heads:
                m[n] = nearest(c, heads)
            elif grp == "rockerarm" and r.random() < 0.55 and heads:
                m[n] = nearest(c, heads)
    return {k: v for k, v in m.items() if v in geom and k in geom and k != v}


def target_velocity(veh, p0, target, t_release, ref):
    """Rough local-frame velocity (used for bolts and sound; sim.prepare computes the exact one)."""
    dt = max(0.075, float(world_time(ref)) - float(world_time(t_release)))
    v = (np.asarray(target) - p0) / dt + np.array((0.0, 0.0, 4.905)) * dt
    n = np.linalg.norm(v)
    return v if n < 8.5 else v * 8.5 / n


def _rot_z(deg):
    a = math.radians(deg)
    return np.array(((math.cos(a), -math.sin(a), 0), (math.sin(a), math.cos(a), 0), (0, 0, 1)))


AXES = dict(x=np.array((1.0, 0, 0)), y=np.array((0, 1.0, 0)), z=np.array((0, 0, 1.0)))


# a cylinder's piston, pin and rod leave together and drift a little apart, turned side-on to the camera
CYL_ROW = dict(sedan=dict(x0=0.84, x1=2.08, y=-0.48, z=1.60, zstep=0.15, t=(13.00, 13.20), face=-74.0, open=1.42),
               truck=dict(x0=1.34, x1=2.74, y=-0.48, z=1.94, zstep=0.13, t=(26.40, 26.58), face=-72.0, open=1.34))


def cylinder_sets(veh, geom, centroids, used):
    """[(row index, [(name, target, release time)])] for every cylinder."""
    pistons = sorted((n for n, g in geom.items() if g["group"] == "piston" and g["kind"] == "engine" and n not in used),
                     key=lambda n: (round(float(centroids[n][0]), 2), -float(centroids[n][1])))
    mates = {p: [p] for p in pistons}
    for group in ("wristpin", "rod"):
        for n, g in geom.items():
            if g["group"] == group and g["kind"] == "engine" and n not in used and pistons:
                p = min(pistons, key=lambda q: float(np.linalg.norm(centroids[q] - centroids[n])))
                mates[p].append(n)
    row = CYL_ROW[veh]
    R = _rot_z(row["face"])
    out = []
    for k, p in enumerate(pistons):
        f = k / max(1, len(pistons) - 1)
        slot = np.array((row["x0"] + (row["x1"] - row["x0"]) * f, row["y"] + (0.07 if k % 2 else -0.05), row["z"] + (row["zstep"] if k % 2 else -row["zstep"] * 0.55)))
        asm = np.mean([centroids[n] for n in mates[p]], axis=0)
        t = row["t"][0] + (row["t"][1] - row["t"][0]) * ((k * 5) % len(pistons)) / max(1, len(pistons) - 1)
        parts = []
        for n in mates[p]:
            off = (centroids[n] - asm) * row["open"]
            if geom[n]["group"] == "wristpin":
                off = off + np.array((0.062, 0.0, 0.0))              # the pin slides out of its bore
            if geom[n]["group"] == "piston":
                off = off + np.array((0.0, 0.0, 0.035))
            parts.append((n, slot + R @ off, t))
        out.append((k, parts))
    return out


def rng_for(name):
    return np.random.default_rng(zlib.crc32(name.encode()) & 0xFFFFFFFF)


def schedule_for(veh, group, kind):
    tab = SEDAN if veh == "sedan" else TRUCK
    if veh == "sedan" and kind == "engine" and group in SEDAN_ENGINE_ONLY:
        return SEDAN_ENGINE_ONLY[group]
    if veh == "sedan" and kind != "engine" and group in ("wire",):
        return None
    return tab.get(group)


def unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-6 else np.array((0.0, 0.0, 1.0))


def velocity(veh, spec, name, c, side_attr):
    """Local-frame (linear, angular) velocity at release."""
    rng = rng_for(name)
    mode = spec["mode"]
    spd = rng.uniform(*spec["spd"]) if spec["spd"][1] > 0 else 0.0
    up = rng.uniform(*spec["up"]) if spec["up"][1] > 0 else 0.0
    jit = rng.normal(0, spec["spread"], 3)
    side = side_attr if side_attr else (1 if c[1] >= 0 else -1)
    centre = np.array(spec["centre"]) if spec["centre"] else EC[veh]
    if mode == "fixed":
        v = np.array(spec["vec"], float) + jit * 0.6
    else:
        if mode == "bank":
            d = unit(np.array((rng.uniform(-0.35, 0.35), side * 0.72, 0.70)))
        elif mode == "side":
            d = unit(np.array((rng.uniform(-0.45, 0.4), side * 1.0, rng.uniform(-0.1, 0.25))))
        elif mode == "sidefix":
            d = unit(np.array(spec["vec"], float) + np.array((rng.uniform(-0.4, 0.4), 0, 0)))
        elif mode == "fan":
            cy = (0.170 if c[1] >= 0 else -0.170) if veh == "sedan" else 0.0
            cz = 0.484 if veh == "sedan" else 1.015
            radial = unit(np.array((0.0, c[1] - cy, c[2] - cz)))
            d = unit(radial + np.array((rng.uniform(-0.5, 0.25), 0, 0.25)))
        elif mode == "turbo":
            hub = np.array((1.975, -0.385, 1.13))
            radial = unit(c - hub + rng.normal(0, 0.03, 3))
            d = unit(radial * 0.8 + np.array((rng.uniform(-0.3, 0.45), -0.65, 0.35)))
        elif mode == "turbowheel":
            d = unit(np.array((0.85 if "comp" in name else -0.2, -0.75, 0.1)))
        else:
            d = unit(c - centre + np.array(spec["bias"]) * 0.35 + rng.normal(0, 0.04, 3))
            d = unit(d + np.array(spec["bias"]) * 0.4)
        v = unit(d + jit) * spd * 1.12 + np.array((0, 0, up * 1.12))
    sp = rng.uniform(*spec["spin"]) if spec["spin"][1] > 0 else 0.0
    axis = unit(rng.normal(0, 1, 3))
    w = axis * sp
    if name.endswith("hood"):
        w = np.array((0.5, -5.2 if veh == "sedan" else -3.9, 0.9 if veh == "sedan" else -0.7))
    if mode == "turbowheel":
        w = np.array((sp, rng.uniform(-6, 6), rng.uniform(-6, 6)))
    if "pulley" in name or "damper" in name:
        w = np.array((sp, rng.uniform(-8, 8), rng.uniform(-8, 8)))
    if veh == "sedan":
        # keep the sedan's debris out of the neighbouring lane
        if v[1] < -2.6:
            v[1] = -2.6 - (-2.6 - v[1]) * 0.25
    elif spec["mode"] != "fixed" and v[1] < -2.0:
        v[1] = -2.0 + (v[1] + 2.0) * 0.22          # keep the truck's front-end pieces out of the lens
    if name == "s_bumperpc_08":
        v = np.array((-0.4, -1.3, 0.8))
    if name.startswith(("t_grillemesh", "t_grillebar_2", "t_grillesur_2", "t_grillesur_5", "t_nosepc_02", "t_nosepc_06", "t_noselip", "t_flare_r2")):
        v = np.array((-1.5, 3.2 + 0.25 * rng.uniform(-1, 1), 0.7))          # away to the far side
    if name.startswith(("t_bumper_end_r", "t_valance_end_r")):
        v = np.array((-2.8, -0.6, -0.3))           # drops along the wheel instead of crossing the lens in the turbo close-up
    # little should go forward into the concrete
    if v[0] > 1.6:
        v[0] = 1.6 + (v[0] - 1.6) * 0.25
    return v, w


def plan(veh, geom):
    """geom: {name: dict(v=(N,3) vehicle-frame verts, kind, group, mass, side, host, role, wheel)}.
    Returns a list of break-away bodies."""
    bodies = []
    centroids = {n: (g["v"].min(0) + g["v"].max(0)) / 2 for n, g in geom.items()}
    used = set()
    host_time = {}

    xtab = SEDAN_X if veh == "sedan" else TRUCK_X
    stick = merges(veh, geom, centroids)
    stuck_to = {}
    for f_, h_ in stick.items():
        stuck_to.setdefault(h_, []).append(f_)
    used.update(stick)

    def add(name, t_video, v, w, followers=(), mass=None, deform=None, target=None, face=None, ref=None):
        followers = list(followers) + stuck_to.get(name, [])
        g = geom[name]
        if deform is None:
            deform = "crush" if g["kind"] in ("panel", "piece", "plastic", "trim") else ("shift" if g["kind"] in ("engine", "struct", "wheelpart") else "shiftg")
        bodies.append(dict(name=name, followers=followers, t=float(t_video), v=np.array(v, float), w=np.array(w, float),
                           mass=float(mass if mass is not None else g["mass"] + sum(geom[f]["mass"] for f in followers)),
                           deform=deform, kind=g["kind"], group=g["group"], target=None if target is None else np.array(target, float),
                           face=face, ref=ref))
        used.add(name)
        used.update(followers)

    # --- detached wheel with its tyre, rim and disc as one body
    wo = WHEEL_OFF[veh]
    wheel_parts = [n for n, g in geom.items() if g["kind"] == "wheelpart" and g.get("wheel") == wo["hub"] and g.get("role") != "caliper"]
    if wheel_parts:
        main = [n for n in wheel_parts if geom[n]["role"] == "tire"][0]
        add(main, wo["t"], wo["vec"], np.array(wo["spin_axis"]) * wo["spin"], [n for n in wheel_parts if n != main], deform="shift")
        cal = [n for n, g in geom.items() if g["kind"] == "wheelpart" and g.get("wheel") == wo["hub"] and g.get("role") == "caliper"]
        susp = [n for n, g in geom.items() if g["group"] in wo["susp"]] + cal
        for n in susp:
            r = rng_for(n)
            t = r.uniform(*wo["t_susp"])
            sgn = 1 if centroids[n][1] > 0 else -1
            add(n, t, (r.uniform(-1.6, 0.2), sgn * r.uniform(1.0, 2.4), r.uniform(0.6, 2.2)), r.normal(0, 5, 3), deform="shift")
    # --- panels with followers
    for group in FOLLOW[veh]:
        members = [n for n, g in geom.items() if g["group"] == group and g["kind"] in ("panel", "trim", "plastic") and n not in used]
        if not members:
            continue
        spec = schedule_for(veh, group, "panel")
        if spec is None:
            continue
        main = max(members, key=lambda n: geom[n]["mass"])
        t = rng_for(main).uniform(*spec["t"])
        v, w = velocity(veh, spec, main, centroids[main], 0)
        add(main, t, v, w, [n for n in members if n != main], deform="crush")
    # --- the exploded view
    def group_members(group):
        return [n for n, g in geom.items() if g["group"] == group and g["kind"] == "engine" and n not in used]

    for name in sorted(geom):
        one = ONE[veh].get(name)
        if one is None or name in used:
            continue
        r = rng_for(name + "x")
        c = centroids[name]
        ref = one.get("ref") or REF[veh]
        tgt = np.array(one["at"], float)
        face = None if one.get("face") is None else (AXES[one["face"][0]], math.radians(one["face"][1]))
        spin = np.array(one["spin"], float) if one.get("spin") else unit(r.normal(0, 1, 3)) * r.uniform(*one["tumble"])
        v = target_velocity(veh, c, tgt, one["t"], ref)
        add(name, one["t"], v, spin, target=tgt, face=face, ref=ref)
        host_time.setdefault(geom[name]["group"], []).append((name, one["t"], v, c))
    row = CYL_ROW[veh]
    for k, parts in cylinder_sets(veh, geom, centroids, used):
        for name, tgt, t in parts:
            if name in used:
                continue
            r = rng_for(name + "x")
            face = (AXES["z"], math.radians(row["face"]))
            spin = unit(r.normal(0, 1, 3)) * (0.22 if geom[name]["group"] == "piston" else 0.08)
            v = target_velocity(veh, centroids[name], tgt, t, REF[veh])
            add(name, t, v, spin, target=tgt, face=face, ref=REF[veh])
            host_time.setdefault(geom[name]["group"], []).append((name, t, v, centroids[name]))
    for group, spec in xtab.items():
        members = sorted(n for n, g in geom.items() if g["group"] == group and g["kind"] == "engine" and n not in used)
        if not members:
            continue
        gc = np.mean([centroids[n] for n in members], axis=0)
        for name in members:
            r = rng_for(name + "x")
            c = centroids[name]
            at = np.array(spec["at"], float)
            if True:
                off = (c - gc) * np.array(spec["S"], float)
                if spec["turn"] and spec["face"] and spec["face"][0] == "z":
                    off = _rot_z(spec["face"][1]) @ off
                tgt = at + off
            tgt = tgt + r.normal(0, spec["jit"], 3)
            tgt[2] = max(tgt[2], 0.22)
            t = r.uniform(*spec["t"])
            ref = spec["ref"] or REF[veh]
            face = None if spec["face"] is None else (AXES[spec["face"][0]], math.radians(spec["face"][1]))
            spin = unit(r.normal(0, 1, 3)) * r.uniform(*spec["tumble"])
            v = target_velocity(veh, c, tgt, t, ref)
            add(name, t, v, spin, target=tgt, face=face, ref=ref)
            host_time.setdefault(group, []).append((name, t, v, c))
    # --- everything else scheduled by group
    for name in sorted(geom):
        g = geom[name]
        if name in used or g["kind"] in ("wheelpart", "interior", "glass_intact", "bolt_host", "crackline"):
            continue
        if g["group"] == "bolt" or g["kind"] == "trim":
            continue
        if g["group"] == "windscreen" and g["kind"] == "shard":
            r = rng_for(name)
            c = centroids[name]
            hit, reach = WS_HIT[veh], WS_BURST[veh]
            d = float(np.linalg.norm(c - hit))
            if d > reach * (0.8 + 0.4 * r.random()):
                continue                       # stays in the frame as crazed laminated glass
            t0 = 10.14 if veh == "sedan" else 23.15
            t = t0 + d * 0.45 + r.uniform(0, 0.08)
            away = c - hit
            if r.random() < (0.84 if veh == "sedan" else 1.01):     # most of it drops into the cabin
                v = np.array((-r.uniform(1.0, 2.8), away[1] * 3.0 + r.normal(0, 0.5), r.uniform(-0.2, 1.1)))
            else:                              # the rest sprays up and back over the roof
                v = np.array((-r.uniform(1.6, 3.8), away[1] * 4.0 + r.normal(0, 0.7), r.uniform(1.4, 2.7)))
            add(name, t, v, r.normal(0, 11, 3), deform="none")
            continue
        if g["kind"] == "shard":
            r = rng_for(name)
            c = centroids[name]
            t0 = 10.035 if veh == "sedan" else 23.035
            t = t0 + r.uniform(0, 0.07)
            sgn = 1 if c[1] > 0 else -1
            v = np.array((r.uniform(-2.6, 0.6), sgn * r.uniform(1.6, 4.8), r.uniform(0.2, 3.2)))
            add(name, t, v, r.normal(0, 16, 3), deform="shiftg")
            continue
        spec = schedule_for(veh, g["group"], g["kind"])
        if spec is None:
            continue
        r = rng_for(name + "t")
        t = r.uniform(*spec["t"])
        v, w = velocity(veh, spec, name, centroids[name], g.get("side", 0))
        add(name, t, v, w)
        host_time.setdefault(g["group"], []).append((name, t, v, centroids[name]))
    # --- bolts: most stay in the flange they were holding, the rest shear off just before it lets go
    index = {b["name"]: b for b in bodies}
    for name in sorted(geom):
        g = geom[name]
        if g["group"] != "bolt" or name in used:
            continue
        host = g.get("host", "")
        cands = host_time.get(host)
        if not cands:
            continue
        c = centroids[name]
        near = min(cands, key=lambda it: np.linalg.norm(it[3] - c))
        r = rng_for(name)
        hb = index.get(near[0])
        if hb is not None:
            verts = np.concatenate([geom[n]["v"] for n in [hb["name"]] + hb["followers"]])
            if float(np.min(np.linalg.norm(verts - c, axis=1))) < 0.035 and r.random() < 0.68:
                hb["followers"].append(name)
                hb["mass"] += float(g["mass"])
                used.add(name)
                continue
        t = near[1] - r.uniform(0.04, 0.30)
        t = max(t, (10.3 if veh == "sedan" else 23.3))
        d = unit(c - EC[veh] + r.normal(0, 0.12, 3))
        v = near[2] * 0.62 + d * r.uniform(0.9, 2.6) + np.array((0, 0, r.uniform(0.3, 1.8)))
        if veh == "sedan" and v[1] < -3.2:
            v[1] = -3.2
        v[0] = min(v[0], 1.3)
        add(name, t, v, r.normal(0, 20, 3), deform="shift")
    return bodies
