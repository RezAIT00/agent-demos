"""GL helpers, math, noise. Everything is generated in code."""
import math
import numpy as np
import moderngl

W, H = 1920, 1080
FPS = 24

FSQ_VS = """
#version 430
in vec2 in_pos;
out vec2 uv;
void main(){ uv = in_pos*0.5+0.5; gl_Position = vec4(in_pos,0.0,1.0); }
"""

NOISE_GLSL = """
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=0.5;} return s; }
float fbm3(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5;} return s; }
"""


class GL:
    def __init__(self):
        self.ctx = moderngl.create_standalone_context(require=430)
        self.quad = self.ctx.buffer(np.array([-1, -1, 1, -1, -1, 1, 1, 1], 'f4').tobytes())
        self._fsq = {}

    def program(self, vs, fs):
        return self.ctx.program(vertex_shader=vs, fragment_shader=fs)

    def pass_prog(self, fs):
        return self.program(FSQ_VS, fs)

    def tex(self, w, h, comps=4, dtype='f2', linear=True, repeat=False):
        t = self.ctx.texture((w, h), comps, dtype=dtype)
        t.filter = (moderngl.LINEAR, moderngl.LINEAR) if linear else (moderngl.NEAREST, moderngl.NEAREST)
        t.repeat_x = repeat
        t.repeat_y = repeat
        return t

    def fbo(self, w, h, comps=4, dtype='f2', linear=True):
        t = self.tex(w, h, comps, dtype, linear)
        return self.ctx.framebuffer(color_attachments=[t])

    def fullscreen(self, prog, fbo, textures=None, blend=None, **uniforms):
        fbo.use()
        ctx = self.ctx
        ctx.disable(moderngl.DEPTH_TEST)
        if blend is None:
            ctx.disable(moderngl.BLEND)
        else:
            ctx.enable(moderngl.BLEND)
            if blend == 'add':
                ctx.blend_func = moderngl.ONE, moderngl.ONE
            elif blend == 'premul':
                ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
            elif blend == 'screen':
                ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_COLOR
        if textures:
            for i, (name, t) in enumerate(textures.items()):
                if name in prog:
                    prog[name].value = i
                    t.use(i)
        set_uniforms(prog, uniforms)
        key = prog.glo
        if key not in self._fsq:
            self._fsq[key] = ctx.vertex_array(prog, [(self.quad, '2f', 'in_pos')])
        self._fsq[key].render(moderngl.TRIANGLE_STRIP)
        ctx.disable(moderngl.BLEND)


def set_uniforms(prog, uniforms):
    for k, v in uniforms.items():
        if k not in prog:
            continue
        u = prog[k]
        if isinstance(v, np.ndarray):
            if v.shape == (4, 4):
                u.write(v.T.astype('f4').tobytes())
            else:
                u.write(v.astype('f4').tobytes())
        elif isinstance(v, (tuple, list)):
            u.value = tuple(float(x) for x in v)
        else:
            u.value = v


# ---------------------------------------------------------------- math
def v3(x, y, z):
    return np.array([x, y, z], dtype=np.float64)


def norm(v):
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1e-12)


def lerp(a, b, t):
    return a + (b - a) * t


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def ease_out(t, p=3):
    return 1 - (1 - clamp(t)) ** p


def ease_in(t, p=3):
    return clamp(t) ** p


def ease_io(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)


def col(h, mul=1.0):
    """'#rrggbb' -> display-space float tuple."""
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]) * mul


def mix(a, b, t):
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def perspective(fovy, aspect, near, far):
    f = 1.0 / math.tan(math.radians(fovy) / 2)
    m = np.zeros((4, 4))
    m[0, 0] = f / aspect
    m[1, 1] = f
    m[2, 2] = (far + near) / (near - far)
    m[2, 3] = 2 * far * near / (near - far)
    m[3, 2] = -1
    return m


def ortho(r, near, far):
    m = np.eye(4)
    m[0, 0] = 1 / r
    m[1, 1] = 1 / r
    m[2, 2] = -2 / (far - near)
    m[2, 3] = -(far + near) / (far - near)
    return m


def look_at(eye, target, up=(0, 1, 0), roll=0.0):
    eye = np.asarray(eye, float)
    f = norm(np.asarray(target, float) - eye)
    up = np.asarray(up, float)
    if abs(np.dot(f, norm(up))) > 0.999:
        up = np.array([0.0, 0.0, -1.0])
    s = norm(np.cross(f, up))
    u = np.cross(s, f)
    if roll:
        c, sn = math.cos(roll), math.sin(roll)
        s, u = s * c + u * sn, -s * sn + u * c
    m = np.eye(4)
    m[0, :3] = s
    m[1, :3] = u
    m[2, :3] = -f
    m[:3, 3] = -m[:3, :3] @ eye
    return m


class Camera:
    def __init__(self, eye, target, fov=40.0, roll=0.0, near=0.5, far=40000.0, up=(0, 1, 0)):
        self.eye = np.asarray(eye, float)
        self.target = np.asarray(target, float)
        self.fov = fov
        self.roll = roll
        self.near = near
        self.far = far
        self.view = look_at(self.eye, self.target, up, roll)
        self.proj = perspective(fov, W / H, near, far)
        self.vp = self.proj @ self.view
        self.right = self.view[0, :3].copy()
        self.up = self.view[1, :3].copy()
        self.fwd = -self.view[2, :3].copy()

    def project(self, p):
        """world -> (x_px, y_px (top-left origin), view depth)."""
        p = np.append(np.asarray(p, float), 1.0)
        c = self.vp @ p
        w = c[3]
        if w <= 1e-6:
            return (-1e5, -1e5, -1.0)
        return ((c[0] / w * 0.5 + 0.5) * W, (0.5 - c[1] / w * 0.5) * H, w)


# ---------------------------------------------------------------- smooth noise on CPU
def _h(i, seed):
    x = math.sin(i * 127.1 + seed * 311.7) * 43758.5453
    return x - math.floor(x)


def noise1(t, seed=0.0):
    i = math.floor(t)
    f = t - i
    f = f * f * (3 - 2 * f)
    return lerp(_h(i, seed), _h(i + 1, seed), f) * 2 - 1


def shake(t, amp, freq=17.0, seed=1.0):
    """3-component camera shake.  Kept slow and heavy: per-frame jitter reads as flicker, not weight."""
    freq, amp = freq * 0.45, amp * 0.8
    return np.array([
        noise1(t * freq, seed) + 0.5 * noise1(t * freq * 2.3, seed + 7),
        noise1(t * freq, seed + 13) + 0.5 * noise1(t * freq * 2.3, seed + 21),
        noise1(t * freq, seed + 29) + 0.5 * noise1(t * freq * 2.3, seed + 37),
    ]) * amp / 1.5


# ---------------------------------------------------------------- vectorised transforms
def rot_axis_angle(axis, ang):
    """axis (N,3), ang (N,) -> (N,3,3)."""
    a = norm(axis)
    x, y, z = a[:, 0], a[:, 1], a[:, 2]
    c, s = np.cos(ang), np.sin(ang)
    C = 1 - c
    R = np.empty((len(a), 3, 3))
    R[:, 0, 0] = c + x * x * C
    R[:, 0, 1] = x * y * C - z * s
    R[:, 0, 2] = x * z * C + y * s
    R[:, 1, 0] = y * x * C + z * s
    R[:, 1, 1] = c + y * y * C
    R[:, 1, 2] = y * z * C - x * s
    R[:, 2, 0] = z * x * C - y * s
    R[:, 2, 1] = z * y * C + x * s
    R[:, 2, 2] = c + z * z * C
    return R


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def basis_from_y(d, hint=(0, 0, 1)):
    """rotation matrix whose +Y column is d."""
    y = norm(d)
    h = np.asarray(hint, float)
    if abs(np.dot(y, norm(h))) > 0.97:
        h = np.array([1.0, 0, 0])
    x = norm(np.cross(y, h))
    z = np.cross(x, y)
    return np.stack([x, y, z], axis=1)


def instances(R, pos, scale, color, emis=(0, 0, 0), mat=0, oid=1, seed=0.0, extra=0.0):
    """Build (N,22) instance array. R (N,3,3), pos (N,3), scale (N,3)."""
    n = len(pos)
    out = np.zeros((n, 22), 'f4')
    M = R * np.asarray(scale, float)[:, None, :]
    out[:, 0:3] = M[:, 0, :]
    out[:, 3] = pos[:, 0]
    out[:, 4:7] = M[:, 1, :]
    out[:, 7] = pos[:, 1]
    out[:, 8:11] = M[:, 2, :]
    out[:, 11] = pos[:, 2]
    out[:, 12:15] = color
    out[:, 15:18] = emis
    out[:, 18] = mat
    out[:, 19] = oid
    out[:, 20] = seed
    out[:, 21] = extra
    return out


def one(pos=(0, 0, 0), scale=(1, 1, 1), color=(1, 1, 1), emis=(0, 0, 0), mat=0, oid=1, R=None, seed=0.0, extra=0.0):
    if R is None:
        R = np.eye(3)
    if np.isscalar(scale):
        scale = (scale, scale, scale)
    return instances(R[None], np.asarray(pos, float)[None], np.asarray(scale, float)[None], color, emis, mat, oid, seed, extra)
