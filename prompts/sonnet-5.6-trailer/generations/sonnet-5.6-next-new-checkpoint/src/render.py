"""GPU renderer for the trailer (headless OpenGL 4.6 via moderngl).

  python src/render.py stills 6 14.2 59.7 --size 1920x1080     PNG frames for review
  python src/render.py video --size 3840x2160                  segmented render to build/seg
Every frame is a pure function of its time, so any part can be re-rendered alone.
"""
import argparse
import json
import math
import re
import subprocess
import sys
import time
import wave
from pathlib import Path

import moderngl
import numpy as np
from PIL import Image

import assets
from eleven import ROOT
from overlay import Overlay, smooth
from poem import BAR, BEAT, DROP, DUM, DURATION, FPS, bar_start

SRC = Path(__file__).resolve().parent
BUILD = ROOT / "build"
SHADERS = SRC / "shaders"
SHUTTER = 0.55          # fraction of the frame the "shutter" is open


def load(name: str) -> str:
    text = (SHADERS / name).read_text(encoding="utf-8")
    return re.sub(r'#include "([^"]+)"', lambda m: (SHADERS / m.group(1)).read_text(encoding="utf-8"), text)


def norm(v):
    v = np.asarray(v, dtype=float)
    return v / np.linalg.norm(v)


class Camera:
    def __init__(self, pos, target, focal, roll=0.0):
        self.pos = np.asarray(pos, float)
        f = norm(np.asarray(target, float) - self.pos)
        r = norm(np.cross(f, [math.sin(roll), math.cos(roll), 0.0]))
        u = np.cross(r, f)
        self.r, self.u, self.f, self.focal = r, u, f, focal

    def uniform(self):
        return tuple(np.concatenate([self.r, self.u, self.f]).astype(float))

    def project(self, p):
        """World point -> (x, y, pixels per world unit) in the 4K reference frame."""
        d = np.asarray(p, float) - self.pos
        z = d @ self.f
        ppu = self.focal * 2160 / z
        return 1920 + (d @ self.r) * ppu, 1080 - (d @ self.u) * ppu, ppu


def setu(prog, **values):
    for name, value in values.items():
        member = prog.get(name, None)
        if member is not None:
            member.value = value


def halton(i, base):
    f, r = 1.0, 0.0
    while i > 0:
        f /= base
        r += f * (i % base)
        i //= base
    return r


# name, start, end, temporal samples
TIMELINE = [
    ("monolith", 0.0, 12.0, 4),
    ("question", 12.0, 16.0, 4),
    ("bulb", 16.0, 20.0, 2),
    ("neural", 20.0, 24.0, 3),
    ("proofs", 24.0, None, 6),
    ("love", None, None, 5),
    ("code", None, 28.0, 4),
    ("fractal", 28.0, 32.0, 2),
    ("stars", 32.0, 36.0, 5),
    ("blackhole", 36.0, 40.0, 3),
    ("eye", 40.0, 44.0, 4),
    ("dawn", 44.0, 48.0, 2),
    ("glass", 48.0, 52.0, 3),
    ("wall", 52.0, 56.0, 3),
    ("pillars", 56.0, DROP + 0.05, 4),
    ("title", DROP + 0.05, DURATION, 4),
]

# post settings per scene
LOOK = {
    "default": dict(exposure=1.0, bloom=0.045, flare=0.05, ca=0.0025, vignette=0.55, grain=0.028, sat=1.0,
                    tint=(1.0, 1.0, 1.0), threshold=1.1),
    "monolith": dict(bloom=0.075, flare=0.16, tint=(0.97, 0.99, 1.04)),
    "question": dict(bloom=0.085, flare=0.05, threshold=0.7),
    "bulb": dict(exposure=1.12, bloom=0.06, flare=0.06),
    "neural": dict(exposure=1.05, bloom=0.095, flare=0.07, ca=0.004, threshold=0.6),
    "proofs": dict(bloom=0.12, flare=0.07, threshold=0.55),
    "love": dict(bloom=0.09, flare=0.05, threshold=0.7),
    "code": dict(bloom=0.07, flare=0.08, ca=0.007),
    "fractal": dict(exposure=1.10, bloom=0.065, flare=0.09, ca=0.006),
    "stars": dict(bloom=0.085, flare=0.14),
    "blackhole": dict(exposure=0.9, bloom=0.06, flare=0.12, vignette=0.45),
    "eye": dict(exposure=1.1, bloom=0.055, flare=0.09),
    "dawn": dict(exposure=0.86, bloom=0.035, flare=0.05, vignette=0.38, sat=1.06, threshold=2.0, grain=0.020),
    "glass": dict(exposure=1.0, bloom=0.060, flare=0.07, threshold=1.3),
    "wall": dict(bloom=0.060, flare=0.07, ca=0.005, threshold=1.3),
    "pillars": dict(bloom=0.055, flare=0.14, threshold=1.0),
    "title": dict(bloom=0.060, flare=0.13, threshold=1.25, vignette=0.5),
}


class Renderer:
    def __init__(self, width, height):
        self.W, self.H = width, height
        self.ctx = ctx = moderngl.create_standalone_context(require=460)
        ctx.gc_mode = None
        ctx.enable(moderngl.PROGRAM_POINT_SIZE)
        self.plan = json.loads((BUILD / "plan.json").read_text(encoding="utf-8"))
        self.cues = self.plan["cues"]
        self.overlay = Overlay(self.plan)
        self.timeline = []
        for name, a, b, n in TIMELINE:
            a = {"love": self.cues["love"], "code": self.cues["midnight"]}.get(name, a)
            b = {"proofs": self.cues["love"], "love": self.cues["midnight"]}.get(name, b)
            self.timeline.append((name, a, b, n))
        self._programs()
        self._targets()
        self._assets()
        self._envelopes()
        self.text_textures = {}
        self._shot_ready = False

    # ------------------------------------------------------------ setup
    def _programs(self):
        ctx = self.ctx
        vs = load("fs.vert")
        self.fs, self.vao = {}, {}
        for name in ("monolith", "space", "bulb", "code", "fractal", "blackhole", "eye", "dawn",
                     "glass", "wall", "title", "accum", "down", "up", "flare", "composite", "nv12_y", "nv12_uv"):
            try:
                prog = ctx.program(vertex_shader=vs, fragment_shader=load(name + ".frag"))
            except Exception as exc:
                raise SystemExit(f"shader {name} failed:\n{exc}")
            self.fs[name] = prog
            self.vao[name] = ctx.vertex_array(prog, [])
        point = load("point.frag")
        self.pt = {}
        for name, vert, frag in (("question", "question.vert", point), ("letters", "letters.vert", load("letters.frag")),
                                 ("polytope", "polytope.vert", point), ("heart", "heart.vert", point),
                                 ("assemble", "assemble.vert", point), ("neural", "neural.vert", point)):
            self.pt[name] = ctx.program(vertex_shader=load(vert), fragment_shader=frag)
        self.streak_prog = ctx.program(vertex_shader=load("streaks.vert"), fragment_shader=load("streaks.frag"))
        self.streak_vao = ctx.vertex_array(self.streak_prog, [])
        self.text_prog = ctx.program(vertex_shader=load("text.vert"), fragment_shader=load("text.frag"))
        self.text_vao = ctx.vertex_array(self.text_prog, [])
        self.shard_prog = ctx.program(vertex_shader=load("shards.vert"), fragment_shader=load("shards.frag"))

    def _tex(self, size, comps=4, dtype="f2", clamp=True):
        t = self.ctx.texture(size, comps, dtype=dtype)
        t.filter = (moderngl.LINEAR, moderngl.LINEAR)
        if clamp:
            t.repeat_x = t.repeat_y = False
        return t

    def _fbo(self, tex):
        return self.ctx.framebuffer(color_attachments=[tex])

    def _targets(self):
        W, H = self.W, self.H
        self.scene_tex = self._tex((W, H))
        self.scene_fbo = self._fbo(self.scene_tex)
        self.accum_tex = self._tex((W, H))
        self.accum_fbo = self._fbo(self.accum_tex)
        self.shot_tex = self._tex((W, H))
        self.shot_fbo = self._fbo(self.shot_tex)
        self.mips = []
        w, h = W, H
        for _ in range(7):
            w, h = max(w // 2, 2), max(h // 2, 2)
            t = self._tex((w, h))
            self.mips.append((t, self._fbo(t)))
        fw, fh = max(W // 4, 2), max(H // 4, 2)
        self.flares = [(t, self._fbo(t)) for t in (self._tex((fw, fh)), self._tex((fw, fh)))]
        self.out_tex = self._tex((W, H))
        self.out_fbo = self._fbo(self.out_tex)
        self.y_tex = self._tex((W, H), 1, "f1")
        self.y_fbo = self._fbo(self.y_tex)
        self.uv_tex = self._tex((W // 2, H // 2), 2, "f1")
        self.uv_fbo = self._fbo(self.uv_tex)
        self.tile = (W // 4, H // 4)
        self.atlas_tex = self._tex((self.tile[0] * 4, self.tile[1] * 4))
        self.atlas_fbo = self._fbo(self.atlas_tex)
        self.hero_tex = self._tex((W, H))           # the screen we are pulling back from
        self.hero_fbo = self._fbo(self.hero_tex)

    def _points(self, name, data, fmt, *attrs):
        vbo = self.ctx.buffer(data.tobytes())
        prog = self.pt[name]
        # drop attributes the compiler optimised away
        parts, names = [], []
        for f, a in zip(fmt.split(), attrs):
            if prog.get(a, None) is None:
                parts.append(f"{int(f[:-1]) * 4}x")
            else:
                parts.append(f)
                names.append(a)
        return self.ctx.vertex_array(prog, [(vbo, " ".join(parts), *names)]), len(data)

    def _assets(self):
        ctx = self.ctx
        times = self.plan["type_times"]
        data, self.qlayout = assets.question_particles(
            self.plan["question"], times, times[0], times[-1] - times[0])
        self.type_dur = times[-1] - times[0]
        self.p_question = self._points("question", data, "3f 4f 1f", "aPos", "aSeed", "aOrder")
        self.p_letters = self._points("letters", assets.letter_particles(), "4f 1f", "aSeed", "aGlyph")
        self.p_poly = self._points("polytope", assets.polytope_particles(), "4f 4f 2f", "aA", "aB", "aU")
        self.p_neural = self._points("neural", assets.neural_particles(), "3f 3f 3f 3f", "aP0", "aP1", "aP2", "aU")
        self.p_heart = self._points("heart", assets.heart_particles(), "3f 4f", "aPos", "aSeed")
        self.p_knot = self._points("assemble", assets.knot_particles(), "3f 4f", "aPos", "aSeed")

        sdf, self.title_size, mask = assets.title_field()
        self.sdf_tex = ctx.texture((sdf.shape[1], sdf.shape[0]), 1, sdf.tobytes(), dtype="f4")
        self.sdf_tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
        self.sdf_tex.repeat_x = self.sdf_tex.repeat_y = False
        self.p_title = self._points("assemble", assets.title_particles(mask, self.title_size), "3f 4f",
                                    "aPos", "aSeed")

        atlas = assets.letter_atlas()
        self.letter_tex = ctx.texture(atlas.size, 1, atlas.tobytes())
        self.letter_tex.build_mipmaps()
        code = assets.code_texture()
        self.code_tex = ctx.texture((code.shape[1], code.shape[0]), 2, np.ascontiguousarray(code).tobytes())
        self.code_tex.build_mipmaps()
        self.code_tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
        self.code_tex.anisotropy = 8.0

        mesh = assets.shard_mesh()
        self.shard_count = len(mesh)
        vbo = ctx.buffer(mesh.tobytes())
        self.shard_vao = ctx.vertex_array(self.shard_prog, [(vbo, "2f 2f 3f 1f", "aUv", "aCentre", "aBary", "aSeed")])

    def _envelopes(self):
        with wave.open(str(BUILD / "voice.wav")) as w:
            sr = w.getframerate()
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768.0
        hop = sr // 100
        n = len(x) // hop
        rms = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(axis=1))
        k = np.hanning(15)
        rms = np.convolve(rms, k / k.sum(), mode="same")
        self.voice_env = np.clip(rms / (np.percentile(rms[rms > 0.01], 95) + 1e-6), 0, 1)
        self.beats = self.plan["beats"]

    def voice(self, t):
        return float(self.voice_env[min(max(int(t * 100), 0), len(self.voice_env) - 1)])

    def pulse(self, t, stressed, rate):
        v = 0.0
        for tb, s, st in self.beats:
            if st == stressed and 0 <= t - tb < 1.5:
                v = max(v, s * math.exp(-(t - tb) * rate))
        return v

    def dum_ages(self, t, n=10):
        ages = [t - tb for tb, s, st in self.beats if st and tb <= t][-n:]
        ages = ages[::-1] + [99.0] * (n - len(ages))
        return [float(a) for a in ages[:n]]

    # ------------------------------------------------------------ scenes
    def common(self, prog, t, start, dur, res, jitter, origin=(0.0, 0.0), cue=None):
        setu(prog, uRes=(float(res[0]), float(res[1])), uJitter=jitter, uOrigin=origin,
             uT=t - start, uDur=dur, uG=t, uKick=self.pulse(t, 1, 7.0), uDa=self.pulse(t, 0, 9.0),
             uVoice=self.voice(t), uCue=(t - cue) if cue is not None else -100.0)

    def quad(self, name, t, start, dur, res, jitter, origin, cue=None, **extra):
        prog = self.fs[name]
        self.common(prog, t, start, dur, res, jitter, origin, cue)
        setu(prog, **extra)
        self.ctx.disable(moderngl.BLEND)
        self.vao[name].render(moderngl.TRIANGLES, vertices=3)

    def points(self, kind, buf, cam, t, start, res, jitter, cue=None, **extra):
        prog = self.pt[kind]
        vao, count = buf
        setu(prog, uRes=(float(res[0]), float(res[1])), uJitter=jitter, uCamPos=tuple(cam.pos),
             uCamRot=cam.uniform(), uFocal=cam.focal, uT=t - start, uG=t, uKick=self.pulse(t, 1, 7.0),
             uVoice=self.voice(t), uCue=(t - cue) if cue is not None else -100.0)
        setu(prog, **extra)
        self.ctx.enable(moderngl.BLEND)
        self.ctx.blend_func = moderngl.ONE, moderngl.ONE
        vao.render(moderngl.POINTS, vertices=count)
        self.ctx.disable(moderngl.BLEND)

    def question_camera(self, t):
        u = t - 12.0
        z = 6.0 - 0.35 * min(u, 1.6) + 2.2 * smooth(1.7, 4.0, u)
        yaw = 0.22 * smooth(1.8, 4.0, u)
        return Camera((math.sin(yaw) * z, 0.5 * smooth(1.8, 4.0, u), math.cos(yaw) * z), (0, 0, 0), 1.5)

    @staticmethod
    def knot_rotation(u):
        ax, ay = 0.55 + 0.30 * u, 0.4 + 0.42 * u
        # same column-major matrices as glass.frag
        rx = np.array([[1, 0, 0], [0, math.cos(ax), math.sin(ax)], [0, -math.sin(ax), math.cos(ax)]])
        ry = np.array([[math.cos(ay), 0, -math.sin(ay)], [0, 1, 0], [math.sin(ay), 0, math.cos(ay)]])
        return rx @ ry          # world -> object

    def title_pose(self, t):
        u = t - DROP
        yaw = 0.52 * (1 - smooth(0.8, 5.2, u)) + 0.045 * math.sin((u - 5.0) * 0.55) * smooth(4.0, 7.0, u)
        pitch = -0.12 * (1 - smooth(0.8, 4.6, u)) + 0.02 * math.sin(u * 0.41)
        cam_z = 6.55 - 0.55 * smooth(0.0, 6.0, u) - 0.018 * u
        return yaw, pitch, cam_z

    def draw(self, name, t, res, jitter=(0.0, 0.0), origin=(0.0, 0.0)):
        """Render scene `name` at global time t into the bound framebuffer."""
        start, end = next((a, b) for n, a, b, _ in self.timeline if n == name)
        dur, u, c = end - start, t - start, self.cues
        q = lambda shader, cue=None, **kw: self.quad(shader, t, start, dur, res, jitter, origin, cue, **kw)

        if name == "monolith":
            q("monolith", uMode=0, uAges=self.dum_ages(t))
        elif name == "question":
            q("space", uStyle=0)
            cam = self.question_camera(t)
            burst = self.plan["burst"] - start
            self.points("question", self.p_question, cam, t, start, res, jitter,
                        uType=self.type_dur, uBurst=burst)
            self.letter_tex.use(0)
            self.points("letters", self.p_letters, Camera((0, 0, 8.5), (0, 0, 0), 1.5), t, start, res, jitter,
                        uBurst=burst, uAtlas=0)
        elif name == "bulb":
            q("bulb", cue=c["answered"])
        elif name == "neural":
            q("space", uStyle=5)
            z = 0.4 + 2.6 * u + 0.28 * u * u
            cam = Camera((0.30 * math.sin(u * 0.9), 0.22 * math.cos(u * 0.7), z),
                         (0.9 * math.sin(u * 0.55 + 0.6), 0.45 * math.sin(u * 0.4), z + 4.0), 1.05, roll=0.16 * u)
            self.points("neural", self.p_neural, cam, t, start, res, jitter, cue=c["everything"])
        elif name == "proofs":
            q("space", uStyle=1)
            cam = Camera((0, 0, 6.2 - 0.9 * u), (0, 0, 0), 1.45, roll=0.12 * u)
            self.points("polytope", self.p_poly, cam, t, start, res, jitter)
        elif name == "love":
            q("space", uStyle=2)
            cam = Camera((0, 0.15, 7.0 - 0.9 * u), (0, 0.02, 0), 1.6, roll=-0.05)
            self.points("heart", self.p_heart, cam, t, start, res, jitter)
        elif name == "code":
            self.code_tex.use(0)
            q("code", uCode=0)
        elif name == "fractal":
            q("fractal")
        elif name == "stars":
            q("space", uStyle=3)
            travel = 7.0 * u + 1.2 * u * u + 7.0 * max(u - 3.0, 0.0) ** 3
            speed = 7.0 + 2.4 * u + 21.0 * max(u - 3.0, 0.0) ** 2
            setu(self.streak_prog, uRes=(float(res[0]), float(res[1])), uJitter=jitter, uTravel=travel,
                 uStretch=0.05 + speed * 0.028, uFocal=0.75, uT=u)
            self.ctx.enable(moderngl.BLEND)
            self.ctx.blend_func = moderngl.ONE, moderngl.ONE
            self.streak_vao.render(moderngl.TRIANGLES, vertices=6 * 11000)
            self.ctx.disable(moderngl.BLEND)
        elif name == "blackhole":
            q("blackhole", cue=c["flips"])
        elif name == "eye":
            self.code_tex.use(0)
            q("eye", cue=c["looking"], uCode=0)
        elif name == "dawn":
            q("dawn")
        elif name == "glass":
            solid = smooth(0.75, 1.75, u)
            q("glass", cue=c["strange"], uSolid=solid)
            if solid < 0.995:
                cam = Camera((0, 0, 6.5 - 1.0 * smooth(0.0, 4.0, u)), (0, 0, 0), 1.9)
                rot = self.knot_rotation(u)          # GLSL wants column-major: obj -> world = rot^T
                self.points("assemble", self.p_knot, cam, t, start, res, jitter,
                            uMode=0, uGather=1.6, uDelay=0.0, uFade=(1 - solid) ** 0.7,
                            uObjRot=tuple(rot.flatten()))
        elif name == "pillars":
            rise = []
            for k in range(6):
                hit = bar_start(14) + k * BEAT + DUM * BEAT
                rise.append(float(1 - (1 - min(max((t - hit + 0.09) / 0.34, 0), 1)) ** 3) if k < 5 else 1.0)
            ages = [t - (bar_start(14) + k * BEAT + DUM * BEAT) for k in range(5)]
            ages = [a if a >= 0 else 99.0 for a in ages] + [99.0] * 5
            q("monolith", uMode=1, uAges=ages, uRise=rise, uSlam=t - DROP, uFreeze=min(t, 59.12))
        elif name == "title":
            q("space", uStyle=4)
            yaw, pitch, cam_z = self.title_pose(t)
            age = t - DROP
            cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
            rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
            ry = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])
            to_obj = rx @ ry
            cam = Camera((0, 0, cam_z), (0, 0, 0), 1.5)
            form = smooth(1.75, 3.0, age)
            self.points("assemble", self.p_title, cam, t, DROP, res, jitter, uMode=1, uGather=2.0, uDelay=0.55,
                        uFade=1.0 - 0.80 * form, uObjRot=tuple(to_obj.flatten()))
            if form > 0.0:
                prog = self.fs["title"]
                self.common(prog, t, DROP, dur, res, jitter, origin)
                self.sdf_tex.use(0)
                setu(prog, uSdf=0, uSize=self.title_size, uForm=form, uYaw=yaw, uPitch=pitch, uCamZ=cam_z,
                     uFocal=1.5)
                self.ctx.enable(moderngl.BLEND)
                self.ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
                self.vao["title"].render(moderngl.TRIANGLES, vertices=3)
                self.ctx.disable(moderngl.BLEND)
        else:
            raise KeyError(name)

    # the wall of worlds: every earlier scene, alive, in an atlas
    TILE_SCENES = [("monolith", 9.6, 0.0), ("question", 14.9, 0.3), ("bulb", 17.9, 0.4), ("neural", 21.4, 0.5),
                   ("proofs", 24.2, 0.15), ("love", 25.1, 0.15), ("code", 26.2, 0.3), ("fractal", 29.9, 0.35),
                   ("stars", 33.2, 0.3), ("blackhole", 37.5, 0.35), ("eye", 41.2, 0.4), ("dawn", 45.8, 0.4),
                   ("glass", None, 0.0)]

    def draw_atlas(self, t):
        tw, th = self.tile
        self.atlas_fbo.use()
        self.atlas_fbo.viewport = (0, 0, tw * 4, th * 4)
        self.atlas_fbo.scissor = None
        self.atlas_fbo.clear()
        for i, (name, base, rate) in enumerate(self.TILE_SCENES[:-1]):
            ox, oy = (i % 4) * tw, (i // 4) * th
            self.atlas_fbo.viewport = (ox, oy, tw, th)
            self.atlas_fbo.scissor = (ox, oy, tw, th)
            # the glass tile is the live continuation of the previous shot
            self.draw(name, base + ((t - 52.0) * rate) % 1.2, (tw, th), origin=(float(ox), float(oy)))
        self.atlas_fbo.scissor = None
        self.atlas_fbo.viewport = (0, 0, tw * 4, th * 4)
        self.atlas_tex.build_mipmaps()
        self.atlas_tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
        # the glass shot carries on at full resolution as the first screen
        self.hero_fbo.use()
        self.hero_fbo.clear()
        self.draw("glass", t, (self.W, self.H))
        self.hero_tex.build_mipmaps()
        self.hero_tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)

    def draw_wall(self, t, jitter):
        self.atlas_tex.use(0)
        self.hero_tex.use(1)
        self.quad("wall", t, 52.0, 4.0, (self.W, self.H), jitter, (0.0, 0.0), self.cues["fit"],
                  uAtlas=0, uHero=1, uStart=12.0, uTiles=13.0)

    def scene_at(self, t):
        for name, a, b, n in self.timeline:
            if a <= t < b:
                return name, a, b, n
        return self.timeline[-1]

    def accumulate(self, name, t, samples, a, b):
        """Temporal supersampling: motion blur and anti-aliasing together."""
        self.accum_fbo.use()
        self.accum_fbo.clear()
        if name == "wall":
            self.draw_atlas(t)
        for s in range(samples):
            dt = ((s + 0.5) / samples - 0.5) * SHUTTER / FPS if samples > 1 else 0.0
            ts = min(max(t + dt, a), b - 1e-4)
            jitter = (halton(s + 1, 2) - 0.5, halton(s + 1, 3) - 0.5) if samples > 1 else (0.0, 0.0)
            self.scene_fbo.use()
            self.scene_fbo.clear()
            if name == "wall":
                self.draw_wall(ts, jitter)
            else:
                self.draw(name, ts, (self.W, self.H), jitter)
            self.accum_fbo.use()
            self.ctx.enable(moderngl.BLEND)
            self.ctx.blend_func = moderngl.ONE, moderngl.ONE
            self.scene_tex.use(0)
            setu(self.fs["accum"], uSrc=0, uWeight=1.0 / samples)
            self.vao["accum"].render(moderngl.TRIANGLES, vertices=3)
            self.ctx.disable(moderngl.BLEND)
            self.ctx.finish()

    def capture_shot(self):
        """The picture that shatters: the six pillars just after the slam."""
        t = DROP + 0.12
        self.accumulate("pillars", t, 4, bar_start(14), DROP + 0.15)
        self.ctx.copy_framebuffer(self.shot_fbo, self.accum_fbo)
        self._shot_ready = True

    # ------------------------------------------------------------ post
    def bloom(self, threshold):
        src = self.accum_tex
        for i, (tex, fbo) in enumerate(self.mips):
            fbo.use()
            src.use(0)
            setu(self.fs["down"], uSrc=0, uThreshold=threshold if i == 0 else 0.0)
            self.vao["down"].render(moderngl.TRIANGLES, vertices=3)
            src = tex
        # anamorphic streaks from the quarter-size level
        src = self.mips[1][0]
        for k, step in enumerate((1.0, 4.0, 14.0)):
            tex, fbo = self.flares[k % 2]
            fbo.use()
            src.use(0)
            setu(self.fs["flare"], uSrc=0, uStep=step, uThreshold=threshold * 1.5 if k == 0 else 0.0)
            self.vao["flare"].render(moderngl.TRIANGLES, vertices=3)
            src = tex
        self.flare_out = src
        self.ctx.enable(moderngl.BLEND)
        self.ctx.blend_func = moderngl.ONE, moderngl.ONE
        for i in range(len(self.mips) - 1, 0, -1):
            self.mips[i - 1][1].use()
            self.mips[i][0].use(0)
            setu(self.fs["up"], uSrc=0, uRadius=1.0)
            self.vao["up"].render(moderngl.TRIANGLES, vertices=3)
        self.ctx.disable(moderngl.BLEND)

    def post_params(self, name, t):
        p = dict(LOOK["default"])
        p.update(LOOK.get(name, {}))
        p.update(zoom=0.0, punch=0.0, shake=[0.0, 0.0], glitch=0.0, flash=0.0, fade=1.0, flip=0.0,
                 invert=0.0, warp=0.0, letter=0.128)
        c = self.cues

        def around(tc, before, after, curve=2.0):
            """0..1 envelope peaking at the cut tc."""
            if tc - before <= t < tc:
                return ((t - (tc - before)) / before) ** curve
            if tc <= t < tc + after:
                return (1 - (t - tc) / after) ** curve
            return 0.0

        def after_(tc, rate):
            return math.exp(-(t - tc) * rate) if tc <= t < tc + 2.0 else 0.0

        # into the cursor, out into the night
        p["flash"] += 1.1 * around(12.0, 0.22, 0.35)
        p["zoom"] += 0.9 * around(12.0, 0.35, 0.25)
        # night -> creature
        p["zoom"] += 0.8 * around(16.0, 0.28, 0.30)
        p["fade"] *= 1 - 0.85 * around(16.0, 0.12, 0.35, 1.0)
        # into the creature's mind
        p["zoom"] += 1.0 * around(20.0, 0.40, 0.35)
        p["flash"] += 0.45 * around(20.0, 0.12, 0.30)
        # three cuts of line VI
        for tc in (24.0, c["love"], c["midnight"]):
            p["flash"] += 0.55 * after_(tc, 14.0)
            p["punch"] += 0.07 * after_(tc, 6.0)
            p["zoom"] += 0.35 * around(tc, 0.07, 0.14)
        # bugs
        p["glitch"] += 1.0 * around(28.0, 0.25, 0.45, 1.0)
        if 28.0 <= t < 32.0:
            p["glitch"] += 0.65 * max(self.pulse(t, 1, 11.0) - 0.15, 0.0)
        p["glitch"] += 0.7 * around(32.0, 0.20, 0.12, 1.0)
        # warp jump
        p["zoom"] += 1.1 * around(32.0, 0.20, 0.45)
        p["zoom"] += 1.3 * around(36.0, 0.55, 0.0001)
        p["flash"] += 1.0 * around(36.0, 0.14, 0.001)
        # the volta: black, then the hole
        if 36.0 <= t < 36.4:
            p["fade"] *= smooth(36.02, 36.4, t)
        # the mirror flips
        if c["flips"] <= t < 40.0:
            u = smooth(c["flips"], c["flips"] + 0.66, t)
            p["flip"] = math.pi * u
            p["invert"] = 1.0 if u > 0.5 else 0.0
            if u >= 0.9999:
                p["flip"] = 0.0
                p["mirror"] = True
        p["fade"] *= 1 - around(40.0, 0.10, 0.20, 1.0)
        # through the pupil into morning
        p["zoom"] += 1.0 * around(44.0, 0.5, 0.35)
        p["flash"] += 0.8 * around(44.0, 0.24, 0.5)
        p["warp"] += 0.9 * around(48.0, 0.35, 0.55)
        p["flash"] += 0.30 * around(48.0, 0.18, 0.35)
        # end of the wall: white out, then silence
        p["flash"] += 0.9 * around(56.0, 0.18, 0.35)
        if 55.9 <= t < 56.5:
            p["fade"] *= 1 - 0.6 * around(56.05, 0.05, 0.4, 1.0)
        # the sixth beat
        p["flash"] += 1.3 * after_(DROP, 9.0)
        p["punch"] += 0.10 * after_(DROP, 4.0)
        p["ca"] += 0.030 * after_(DROP, 3.0)
        p["zoom"] += 0.5 * after_(DROP, 7.0)

        # heartbeat on the camera
        k = self.pulse(t, 1, 11.0)
        amp = 0.0022 * k + (0.012 * after_(36.0 + DUM * BEAT, 4.0)) + 0.016 * after_(DROP, 4.5)
        if 56.0 <= t < DROP:
            amp += 0.007 * max(self.pulse(t, 1, 8.0), 0.0)
        p["shake"] = [amp * math.sin(t * 91.7), amp * math.cos(t * 77.3)]
        p["punch"] += 0.006 * k + 2.2 * amp
        p["ca"] += 0.002 * k
        # the cinema bars break when the dream will not fit
        p["letter"] = 0.128 * (1 - smooth(c["fit"] - 0.02, c["fit"] + 0.32, t))
        p["fade"] *= smooth(0.0, 0.5, t) * (1 - smooth(71.45, 71.98, t))
        return p

    def meter(self, t):
        lit = [0.0] * 12
        sixth = 1.0 if t >= DROP else 0.0
        alpha = smooth(0.8, 1.6, t) * (1 - smooth(65.4, 66.4, t))
        if t < DROP:
            bar = int(t // BAR)
            local = t - bar * BAR
            for k in range(5):
                for j, tb in enumerate((k * BEAT, k * BEAT + DUM * BEAT)):
                    if local >= tb:
                        a = local - tb
                        lit[k * 2 + j] = (0.30 if j == 0 else 0.55) + (0.45 if j else 0.35) * math.exp(-a * 6.0)
            if local > 5 * BEAT:               # the silence: look at the empty place
                v = math.sin(math.pi * (local - 5 * BEAT) / BEAT)
                lit[10] = lit[11] = v
            if bar == 14 and t >= DROP - DUM * BEAT:
                lit[10] = 1.0
        else:
            hit = [s for s in self.beats if s[2] and DROP <= s[0] <= t]
            n = len(hit) - 1
            age = t - hit[-1][0] if hit else 9.0
            for i in range(12):
                lit[i] = 0.55
            j = (5 + n) % 6
            lit[j * 2] = lit[j * 2 + 1] = 0.55 + 0.45 * math.exp(-age * 5.0)
            if t < DROP + 0.8:
                lit = [1.6 * math.exp(-(t - DROP) * 2.0) + 0.55] * 12
        return tuple(lit), alpha, sixth

    def composite(self, name, t, frame):
        p = self.post_params(name, t)
        self.bloom(p["threshold"])
        self.out_fbo.use()
        self.accum_tex.use(0)
        self.mips[0][0].use(1)
        self.flare_out.use(2)
        prog = self.fs["composite"]
        flip, invert = p["flip"], p["invert"]
        if p.get("mirror"):
            flip, invert = math.pi, 1.0
        lit, alpha, sixth = self.meter(t)
        setu(prog, uHdr=0, uBloom=1, uFlare=2, uRes=(float(self.W), float(self.H)), uG=t, uFrame=float(frame),
             uExposure=p["exposure"], uBloomAmt=p["bloom"], uFlareAmt=p["flare"], uCA=p["ca"],
             uVignette=p["vignette"], uGrain=p["grain"], uSat=p["sat"], uTint=p["tint"],
             uZoomBlur=p["zoom"], uPunch=p["punch"], uShake=tuple(p["shake"]), uGlitch=p["glitch"],
             uFlash=p["flash"], uFade=p["fade"], uFlip=flip, uInvert=invert, uLetter=p["letter"],
             uWarp=p["warp"], uMeter=list(lit), uMeterAlpha=alpha * min(p["fade"] * 1.5, 1.0), uSixth=sixth)
        self.vao["composite"].render(moderngl.TRIANGLES, vertices=3)
        return p

    def draw_text(self, t, fade):
        camera = None
        if 12.0 <= t < 16.0:
            camera = {"project": self.question_camera(t).project, "question": self.qlayout}
        sprites = self.overlay.sprites(t, camera)
        if not sprites:
            return
        self.out_fbo.use()
        self.ctx.enable(moderngl.BLEND)
        self.ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
        prog = self.text_prog
        for s in sprites:
            if s["alpha"] <= 0.003:
                continue
            item = s["item"]
            tex = self.text_textures.get(item["key"])
            if tex is None:
                data = np.ascontiguousarray(item["data"])
                tex = self.ctx.texture((item["w"], item["h"]), 2, data.tobytes())
                tex.build_mipmaps()
                tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
                tex.repeat_x = tex.repeat_y = False
                self.text_textures[item["key"]] = tex
            tex.use(0)
            setu(prog, uTex=0, uCenter=s["center"], uHalf=s["half"], uScale=s["scale"], uAngle=s["angle"],
                 uSkew=0.0, uColor=s["color"], uGlow=s["glow"], uAlpha=s["alpha"] * fade, uSoft=s["soft"],
                 uShadow=s["shadow"], uSplit=s["split"], uAdd=s["add"], uBacking=s["backing"])
            self.text_vao.render(moderngl.TRIANGLES, vertices=6)
        self.ctx.disable(moderngl.BLEND)

    def frame(self, t, frame=0, samples=None):
        name, a, b, n = self.scene_at(t)
        if name == "title" and not self._shot_ready:
            self.capture_shot()
        self.accumulate(name, t, samples or n, a, b)
        if name == "title" and t - DROP < 1.7:
            self.accum_fbo.use()
            self.ctx.enable(moderngl.BLEND)
            self.ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
            self.shot_tex.use(0)
            setu(self.shard_prog, uShot=0, uAge=max(t - DROP - 0.05, 0.0), uAspect=self.W / self.H)
            self.shard_vao.render(moderngl.TRIANGLES, vertices=self.shard_count)
            self.ctx.disable(moderngl.BLEND)
        p = self.composite(name, t, frame)
        self.draw_text(t, min(p["fade"] * 1.2, 1.0))

    def image(self) -> Image.Image:
        raw = self.out_fbo.read(components=3, dtype="f1")
        return Image.frombytes("RGB", (self.W, self.H), raw).transpose(Image.FLIP_TOP_BOTTOM)

    def nv12(self, frame):
        for prog_name, fbo in (("nv12_y", self.y_fbo), ("nv12_uv", self.uv_fbo)):
            fbo.use()
            self.out_tex.use(0)
            setu(self.fs[prog_name], uSrc=0, uFrame=float(frame))
            self.vao[prog_name].render(moderngl.TRIANGLES, vertices=3)
        return self.y_fbo.read(components=1, alignment=1), self.uv_fbo.read(components=2, alignment=1)


def segments(timeline):
    out = []
    for i, (name, a, b, _) in enumerate(timeline):
        f0, f1 = round(a * FPS), round(b * FPS)
        out.append((f"{i:02d}_{name}", f0, f1))
    return out


def render_video(r: Renderer, only, force):
    seg_dir = BUILD / f"seg_{r.H}"
    seg_dir.mkdir(parents=True, exist_ok=True)
    started = time.time()
    names = []
    for name, f0, f1 in segments(r.timeline):
        path = seg_dir / f"{name}.mp4"
        names.append(path)
        if only and not any(name.endswith(o) for o in only):
            continue
        if path.exists() and not force and not only:
            print(f"skip {name}")
            continue
        tmp = path.with_suffix(".part.mp4")
        cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "nv12", "-s", f"{r.W}x{r.H}",
               "-r", str(FPS), "-color_range", "tv", "-colorspace", "bt709", "-i", "-",
               "-c:v", "hevc_nvenc", "-preset", "p6", "-tune", "hq", "-rc", "constqp", "-qp", "12",
               "-g", "60", "-bf", "3", "-color_range", "tv", "-colorspace", "bt709",
               "-color_primaries", "bt709", "-color_trc", "bt709", str(tmp)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        t0 = time.time()
        for f in range(f0, f1):
            r.frame(f / FPS, f)
            y, uv = r.nv12(f)
            proc.stdin.write(y)
            proc.stdin.write(uv)
        proc.stdin.close()
        if proc.wait():
            raise SystemExit(f"ffmpeg failed on {name}")
        tmp.replace(path)
        print(f"{name}: {f1 - f0} frames in {time.time() - t0:.1f}s "
              f"({(f1 - f0) / (time.time() - t0):.1f} fps), total {time.time() - started:.0f}s", flush=True)
    if all(p.exists() for p in names):
        listing = seg_dir / "list.txt"
        listing.write_text("".join(f"file '{p.name}'\n" for p in names), encoding="utf-8")
        print(f"all segments present -> {listing}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["stills", "video"])
    ap.add_argument("times", nargs="*", type=float)
    ap.add_argument("--size", default="1920x1080")
    ap.add_argument("--samples", type=int, default=0)
    ap.add_argument("--out", default=str(BUILD / "stills"))
    ap.add_argument("--only", nargs="*", help="re-render only these segments")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    w, h = map(int, args.size.lower().split("x"))
    r = Renderer(w, h)
    print("GPU:", r.ctx.info["GL_RENDERER"])
    if args.mode == "stills":
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=True)
        for t in args.times:
            t0 = time.time()
            r.frame(t, int(t * FPS), args.samples or None)
            r.image().save(out / f"t{t:06.2f}.png")
            print(f"t={t:6.2f} {r.scene_at(t)[0]:10s} {time.time() - t0:.2f}s")
        print("GL error:", r.ctx.error)
    else:
        render_video(r, args.only, args.force)


if __name__ == "__main__":
    sys.exit(main())
