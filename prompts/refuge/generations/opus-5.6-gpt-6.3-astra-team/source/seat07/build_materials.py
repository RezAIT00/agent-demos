"""REFUGE / seat 07. Rebuild with blender -b --factory-startup -noaudio -P build_materials.py
Pass -- --stage to leave the build as tests/candidate.blend for a look check.
All measurements in metres. Colour constants are scene-linear.
"""
import os, sys
if sys.platform == 'win32':
    import ctypes
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'common')]
import bpy
import refuge_common as rc

import math, time

# Viewport base colours, roughness, metalness. Also used in the speed baseline.
FINISHES = {
    "enamel_white":    ((.665, .625, .517), .42, .035),
    "enamel_yellow":   ((.824, .422, .027), .43, .035),
    "connector_yellow":((.941, .487, .036), .39, .04),
    "steel_dark":      ((.061, .073, .080), .47, .74),
    "steel_bare":      ((.335, .359, .350), .34, .85),
    "rust_torn":       ((.232, .063, .019), .76, .13),
    "chrome":          ((.617, .662, .663), .205, .95),
    "rubber_black":    ((.012, .015, .017), .56, .0),
    "rubber_grey":     ((.047, .052, .052), .51, .0),
    "hose_orange":     ((.542, .105, .017), .50, .0),
    "glass_lens":      ((.022, .162, .218), .094, .15),
    "glass_lamp":      ((.248, .260, .234), .204, .11),
    "decal_black":     ((.008, .010, .010), .72, .0),
    "decal_grey":      ((.112, .115, .105), .68, .0),
    "decal_pale":      ((.656, .610, .477), .58, .0),
    "soil_crust":      ((.089, .048, .026), .90, .0),
}


def rgba(v):
    if isinstance(v, (float, int)):
        return (v, v, v, 1)
    return (*v, 1) if len(v) == 3 else v


def tint(c, f):
    return tuple(x * f for x in c)


def place_nodes(tree):
    # Longest path to the output. All links flow left to right, including
    # shared texture inputs. Compact utility nodes leave room for the ramps.
    src = {n: [] for n in tree.nodes}
    for link in tree.links:
        src[link.to_node].append(link.from_node)
    depth, order = {}, []
    def visit(n, d=0):
        if depth.get(n, -1) >= d:
            return
        if n not in depth:
            order.append(n)
        depth[n] = d
        for p in src[n]:
            visit(p, d + 1)
    visit(next(n for n in tree.nodes if n.type in ('OUTPUT_MATERIAL','GROUP_OUTPUT')))
    for n in list(tree.nodes):
        if n not in depth:
            tree.nodes.remove(n)
    for d in range(1 + max(depth.values())):
        nodes = [n for n in order if depth[n] == d]
        h = [90 if n.hide else {'BSDF_PRINCIPLED':670, 'VALTORGB':335,
             'TEX_NOISE':400, 'BUMP':260, 'NEW_GEOMETRY':300, 'MIX':265,
             'MAP_RANGE':310,'GROUP':400,'GROUP_INPUT':325,'GROUP_OUTPUT':245}.get(n.type, 205) for n in nodes]
        y = sum(h) * .5
        for n, dh in zip(nodes, h):
            n.location = (300 - d * 285, y)
            y -= dh


class Surface:
    def __init__(self, name):
        self.name = name
        self.base, self.rough, self.metal = FINISHES[name]
        self.mat = m = bpy.data.materials.new("M_" + name)
        m.use_fake_user = True
        m.use_nodes = True
        m.diffuse_color = rgba(self.base)
        m.roughness, m.metallic = self.rough, self.metal
        self.tree = m.node_tree
        self.tree.nodes.clear()
        self.bsdf = self.node("BsdfPrincipled", name.replace('_', ' ').title())
        self.bsdf.width = 230
        self.feed(self.node("OutputMaterial"), 'Surface', self.bsdf.outputs[0])
        self.age = self.control("ageing")
        self.geo = self.node("NewGeometry", "World metres")
        self.p = self.geo.outputs["Position"]
        self.z = self.split(self.p)[2]
        self.nz = self.split(self.geo.outputs["Normal"])[2]
        wear = self.node("VertexColor", "wear | edge / recess")
        wear.layer_name = 'wear'
        self.edge, self.recess, _ = self.split(wear.outputs["Color"])
        self.dist = self.node("CameraData", "Detail falloff").outputs['View Distance']
        self.close = self.map(self.dist, .38, 2.1, 1, .14, "Suppress distant grain")
        if "enamel" in name or "connector" in name:
            self.enamel()
        elif name.startswith("decal"):
            self.decal()
        elif name.startswith("glass"):
            self.glass()
        elif name.startswith("rubber") or name == "hose_orange":
            self.rubber()
        elif name == "soil_crust":
            self.soil()
        else:
            self.steel()
        place_nodes(self.tree)

    def node(self, kind, label='', compact=False):
        n = self.tree.nodes.new("ShaderNode" + kind)
        n.label = label
        n.hide = compact
        n.width = 200 if kind != 'ValToRGB' else 247
        return n

    def feed(self, n, k, value):
        socket = n.inputs[k]
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = rgba(value) if socket.type == 'RGBA' else value

    def module(self, text, params, outputs, operation):
        """Named node groups share wear and dirt logic. All animation remains
        in the material's own CTRL Value node for straightforward remapping."""
        key = "S7_" + text
        group = bpy.data.node_groups.get(key)
        if group is None:
            group = bpy.data.node_groups.new(key,'ShaderNodeTree')
            for name, kind, _ in params:
                group.interface.new_socket(name=name,in_out='INPUT',socket_type='NodeSocket'+kind)
            for name, kind in outputs:
                group.interface.new_socket(name=name,in_out='OUTPUT',socket_type='NodeSocket'+kind)
            gi = group.nodes.new('NodeGroupInput')
            go = group.nodes.new('NodeGroupOutput')
            sub = object.__new__(Surface)
            sub.name, sub.tree = self.name, group
            vals = operation(sub,*gi.outputs[:len(params)])
            for i, val in enumerate(vals):
                sub.feed(go,i,val)
            place_nodes(group)
        n = self.node("Group",text)
        n.node_tree = group
        n.width = 226
        n.use_custom_color, n.color = True, (.19,.29,.28)
        for i, (_,_,value) in enumerate(params):
            self.feed(n,i,value)
        return n.outputs[:]

    def control(self, prop):
        n = self.node('Value', 'CTRL / ' + prop)
        n.name = 'S7_' + prop
        n.use_custom_color, n.color = True, (.26,.41,.24)
        rc.drive(n.outputs[0], 'default_value', prop)
        return n.outputs[0]

    def op(self, op, *args, clamp=False, label=''):
        n = self.node('Math', label or op.replace('_',' ').title(), True)
        n.operation, n.use_clamp = op, clamp
        for i, x in enumerate(args):
            self.feed(n, i, x)
        return n.outputs[0]

    def add(self, a, b, **kw):
        return self.op('ADD', a, b, **kw)

    def mul(self, a, b, **kw):
        return self.op('MULTIPLY', a, b, **kw)

    def mad(self, a, b, c, **kw):
        return self.op('MULTIPLY_ADD', a, b, c, **kw)

    def vec(self, op, a, b, label=''):
        n = self.node('VectorMath', label or op.replace('_',' ').title(), True)
        n.operation = op
        self.feed(n, 0, a)
        self.feed(n, 1, b)
        return n.outputs[1 if op in ('DOT_PRODUCT','DISTANCE') else 0]

    def split(self, v):
        n = self.node('SeparateXYZ', '', True)
        self.feed(n, 0, v)
        return n.outputs[:]

    def map(self, v, lo, hi, a=0, b=1, label=""):
        if all(isinstance(x, (float,int)) for x in (lo,hi,a,b)) and a == 0 and b == 1:
            return self.mad(v, 1/(hi-lo), -lo/(hi-lo), clamp=True, label=label or f"{lo:g} to {hi:g}")
        n = self.node('MapRange', label, True)
        n.clamp = True
        for i, x in enumerate((v, lo, hi, a, b)):
            self.feed(n, i, x)
        return n.outputs[0]

    def mix(self, fac, a, b, label='', color=True):
        n = self.node("Mix", label, True)
        n.data_type = "RGBA" if color else "FLOAT"
        n.clamp_factor = True
        self.feed(n, 0, fac)
        self.feed(n, 6 if color else 2, a)
        self.feed(n, 7 if color else 3, b)
        return n.outputs[2 if color else 0]

    def blend(self, fac, a, b, label=''):
        return self.mix(fac, a, b, label, color=False)

    def noise(self, scale, detail, label, coord=None, rough=.61):
        n = self.node("TexNoise", label)
        n.noise_dimensions = "3D"
        n.normalize = True
        self.feed(n, "Vector", self.p if coord is None else coord)
        self.feed(n, "Scale", scale)
        self.feed(n, "Detail", detail)
        self.feed(n, "Roughness", rough)
        return n.outputs[0]

    def ramp(self, v, label, stops):
        n = self.node("ValToRGB", label)
        self.feed(n, 0, v)
        r = n.color_ramp
        r.interpolation = 'LINEAR'
        r.elements.remove(r.elements[-1])
        for j, (p, c) in enumerate(stops):
            e = r.elements.new(p) if j else r.elements[0]
            e.position, e.color = p, rgba(c)
        return n.outputs[0]

    def finish(self, color, rough, metal, height=None, distance=.00025, strength=.5, **kw):
        if height is not None:
            n = self.node("Bump", f"Relief | {distance*1000:.3f} mm")
            self.feed(n, "Distance", distance)
            self.feed(n, "Strength", strength)
            self.feed(n, "Height", height)
            self.feed(self.bsdf, "Normal", n.outputs['Normal'])
        for key, val in [('Base Color',color),('Roughness',rough),('Metallic',metal),*kw.items()]:
            self.feed(self.bsdf, key, val)

    def drips(self, coords):
        # Evaluate three little gravity streaks together in XYZ registers.
        # The row includes both bolt centres and the bottom edges of sockets.
        # Above the source, fall off in 3 mm. Below, taper over 6 to 17 cm.
        x, _, z = self.split(self.p)
        slope = self.mad(self.age,-.069,.111)
        tail = self.vec("MULTIPLY", slope, (.83,1.11,.97))
        scale = self.vec("ADD", tail, (1,1,1))
        groups = []
        for start in coords:
            xs, zs = zip(*start)
            off = self.vec("SUBTRACT",x,xs)
            rect = self.vec("ABSOLUTE",off,(0,0,0))
            dz = self.vec("SUBTRACT",z,zs)
            above = self.vec("MAXIMUM",dz,(0,0,0))
            dx = self.vec("ADD",rect,self.vec("MULTIPLY",above,scale))
            groups.append(self.vec("SUBTRACT",dx,self.vec("MULTIPLY",dz,tail)))
        r = groups[0]
        for g in groups[1:]:
            r = self.vec("MINIMUM",r,g)
        a,b,c = self.split(r)
        d = self.op("MINIMUM",self.op("MINIMUM",a,b),c)
        d = self.mad(self.pit,.006,d)
        return self.map(d,.013,.004,label="Bolt weeps | gravity")

    def drainage(self):
        # X,Z anchors in the hero projection. Vertical projection makes the
        # runs continuous over the raised safety stripe and onto lower steel.
        if self.name in ('enamel_white', 'enamel_yellow'):
            origin = [((-1.24218,1.36752),(-1.20090,1.38393),(-.88399,1.30859)),
                      ((-.91587,1.33623),(-1.27896,1.18407),(-.94956,1.09853))]
            if self.name == 'enamel_white':
                origin.append(((-.560,.963),(-.42667,.823),(-.29333,.683)))
        elif self.name == 'steel_dark':
            origin = [((-.044,.92),(.036,.92),(-.010,.97)),
                      ((-.108,.9),(.097,.89),(.193,.71))]
        else:
            return
        drip = self.drips(origin)
        # Rust sediment and a narrower dark centre thread. Stains can grow
        # across the paint without cutting through it or changing its relief.
        self.run = self.mad(drip,self.mad(self.run,.51,.67),self.run,clamp=True,label="Rain below fasteners")

    def weather(self, zone=False, small=False):
        variant = {'enamel_white':'Armour', 'enamel_yellow':'Safety stripe',
                   'connector_yellow':'Connector', 'steel_dark':'Dark steel'}.get(self.name,'Alloy')
        params = [('Position','Vector',self.p),('Age','Float',self.age),('Edge','Float',self.edge),
                  ('Crevice','Float',self.recess),('Up','Float',self.nz),('Near','Float',self.close)]
        outputs = [('Depth','Float'),('Runoff','Float'),('Patina','Float'),('Pits','Float'),('Oxide','Color')]
        def make(t,pos,age,edge,recess,nz,near):
            t.p,t.age,t.edge,t.recess,t.nz,t.close = pos,age,edge,recess,nz,near
            t.weather_fields(zone,small)
            return t.damage,t.run,t.cloud,t.grit,t.rust
        self.damage,self.run,self.cloud,self.grit,self.rust = self.module(variant+" corrosion",params,outputs,make)

    def weather_fields(self, zone, small):
        # No time-varying noise coordinates. Advancing the threshold can only
        # expand an existing island, so rust fingerprints survive the time jump.
        self.cloud = self.noise(32 if small else 14.3, 2, "Corrosion sites")
        self.pit = self.noise(155 if small else 96, 1, "Oxide islands")
        self.fine = self.noise(760 if small else 430, 0, "Pitted surface")
        self.grit = self.blend(self.close, .50, self.fine, "Near field grain")
        self.rib = 0.
        if self.name == "enamel_white":
            # Local frame of the second hanging rib, x axis across its 75 mm width.
            dp = self.vec("SUBTRACT", self.p, (-.49028,-.22667,.66522), "R-2 centre")
            across = self.vec("DOT_PRODUCT", dp, (.93969,0,-.34202))
            width = self.map(self.op("ABSOLUTE", across), .072, .034)
            depth = self.vec("MULTIPLY", dp, (1,2.8,1))
            length = self.map(self.vec("DISTANCE", depth, (0,0,0)), .29, .22)
            rib = self.mul(width,length,label="R-2 weathering")
            # Below the clevis, preserve a little original white paint behind
            # the identification stamp. The rib stays more corroded overall.
            along = self.vec("DOT_PRODUCT",dp,(.34202,0,.93969))
            stamp = self.map(self.op("ABSOLUTE",self.add(along,-.114)),.050,.017)
            self.rib = self.mul(rib,self.mad(stamp,-1.25,1))
        # Anisotropy is applied to world position before any object transform.
        down = self.vec("MULTIPLY", self.p, (1, 1, .043), "Gravity | -Z")
        run = self.noise(114, 1, "Runoff channels", down)
        slope = self.map(self.op("ABSOLUTE",self.nz),.96,.34)
        self.run = self.mul(self.map(self.mad(self.age,.031,run),.555,.757),slope,label="Rain on verticals")
        # Monotonic corrosion depth. Edges flake first, rust forms underneath.
        core = self.blend(.32, self.cloud, self.pit)
        x = self.mad(self.fine, .083, self.add(core, -.0415))
        impact = self.map(self.pit,.70,.791,label="Stone impacts")
        x = self.mad(impact,.050,x)
        x = self.mad(self.edge, .125, x)
        x = self.mad(self.recess, .067, x)
        x = self.mad(self.run, .048, x)
        if self.name == "enamel_white":
            x = self.mad(self.rib, .083, x)
        if zone:
            x = self.add(x,-.040 if self.name == 'enamel_yellow' else -.014)
        self.damage = self.mad(self.age,.039 if self.name == "enamel_yellow" else .057,x,label="Advancing corrosion")
        # Intermittent films sit in the deeper patches. Keep the underlying
        # relief independent of these fine surface stains to save derivatives.
        self.run = self.mul(self.run,self.map(self.cloud,.29,.64,.26,1))
        self.drainage()
        self.rust = self.ramp(self.mad(self.pit,.52,self.mul(self.grit,.48)), "Burnt umber to ferric orange", [
            (.23,(.046,.015,.009)),(.42,(.117,.032,.013)),(.54,(.223,.056,.015)),
            (.61,(.327,.096,.022)),(.695,(.454,.185,.065)),(.784,(.102,.030,.012))])

    def grime(self, color, rough, metal, cloud, grit, cover=1):
        params = [('Base','Color',color),('Roughness','Float',rough),('Metal','Float',metal),
                  ('Height','Float',self.z),('Up','Float',self.nz),('Recess','Float',self.recess),
                  ('Patina','Float',cloud),('Pits','Float',grit),('Age','Float',self.age),('Coverage','Float',cover)]
        outputs = [('Base','Color'),('Roughness','Float'),('Metal','Float')]
        return self.module("Soil and lichen",params,outputs,Surface.dust_fields)

    def dust_fields(self,color,rough,metal,z,nz,recess,cloud,grit,age,cover):
        ground = self.map(self.mad(cloud,.20,z), .47,.16)
        grit_dirt = self.mad(grit, .52, .41)
        soil = self.mul(self.mad(recess, .78, ground, clamp=True), grit_dirt)
        up = self.map(nz,.075,.73)
        bloom = self.map(self.mad(grit,.41,cloud),.687,.762)
        lichen = self.mul(self.mul(bloom,up),self.mul(age,cover),label="Green-grey bloom")
        col = self.mix(soil,color,(.069,.041,.023),"Earth in seams")
        leaf = self.mix(self.map(grit,.36,.64),(.065,.084,.045),(.179,.211,.119),"Grey lichen and algae")
        col = self.mix(self.mul(lichen,.80),col,leaf,"Lichen on upper faces")
        dirt = self.add(soil,lichen,clamp=True)
        return col, self.blend(dirt,rough,.87),self.blend(dirt,metal,0)

    def enamel(self):
        self.weather(True, self.name == "connector_yellow")
        base = self.mix(self.map(self.cloud,.31,.67), tint(self.base,1.12),tint(self.base,.77),"Faded finish")
        base = self.mix(self.mul(self.run,.32 if self.name == 'enamel_yellow' else .49),base,(.195,.063,.022),"Rust stains")
        # Registrations shared by colour and the packed physical properties.
        border = self.map(self.damage,.594,.609,label="Paint loss")
        sub = self.ramp(self.damage, "Primer / undercut / bare steel / oxide lip", [
            (.606,(.051,.035,.024)), (.615,(.303,.215,.136)),(.626,(.219,.154,.098)),
            (.633,(.029,.022,.016)),(.641,(.239,.242,.219)),(.657,(.127,.132,.132)),
            (.664,(.027,.013,.008))])
        oxide = self.map(self.damage,.663,.680)
        paint = self.mix(border,base,self.mix(oxide,sub,self.rust,"Exposed iron"),"Chipped paint")
        prop = self.ramp(self.damage, "R roughness / G metal / B relief", [
            (.39,(.36,.035,.96)),(.594,(.47,.035,.93)),(.605,(.62,.08,.66)),
            (.620,(.65,.09,.69)),(.634,(.39,.60,.24)),(.643,(.29,.84,.32)),
            (.657,(.35,.80,.29)),(.666,(.71,.12,.11)),(.683,(.76,.10,.34)),(.83,(.90,.035,.58))])
        rough, metal, relief = self.split(prop)
        rough = self.mad(self.grit,.33,self.add(rough,-.165),clamp=True)
        height = self.mad(self.grit,self.mad(oxide,.78,.23),relief)
        col,r,m = self.grime(paint,rough,metal,self.cloud,self.grit)
        self.finish(col,r,m,height,.00041,.61)

    def steel(self):
        chrome = self.name == "chrome"
        torn = self.name == "rust_torn"
        self.weather()
        grainpos = self.vec('MULTIPLY',self.p,(.10,.72,1),"Tool direction")
        grain = self.noise(740 if chrome else 340,0,"Grinding marks",grainpos)
        grain = self.blend(self.close,.5,grain)
        base = self.mix(self.map(self.cloud,.27,.72),tint(self.base,.53),tint(self.base,1.28),"Mill scale")
        score = self.mad(self.edge,-.11,self.damage)
        score = self.mad(self.run,.034,score)
        start = {"chrome":.701,"rust_torn":.365,"steel_dark":.603,"steel_bare":.631}[self.name]
        spar = None
        if self.name in ("steel_bare","chrome"):
            # On the exposed struts the reflective alloy can mirror the sky
            # so closely it loses its silhouette. Oxidise the upward ends.
            x = self.split(self.p)[0]
            spar = self.mul(self.map(x,.356,.49),self.map(self.z,.37,.54),label="Broken upper spars")
            score = self.mad(spar,.155 if chrome else .079,score)
            base = self.mix(spar,base,(.047,.054,.058),"Blackened fracture")
        ox = self.map(score,start,start+.051)
        base = self.mix(self.mul(self.run,.39),base,(.150,.050,.017),"Iron wash")
        col = self.mix(ox,base,self.rust,"Oxidation")
        glint = self.map(self.mad(self.grit,.71,self.edge),.763,1.26)
        glint = self.mul(glint,self.mad(self.age,-.31,.80))
        if spar is not None:
            glint = self.mul(glint,self.mad(spar,-.68,1))
        col = self.mix(glint,col,(.477,.476,.404),"Fresh fracture" if torn else "Burnished edges")
        metal = self.blend(glint,self.blend(ox,.82 if torn else self.metal,.12),.91)
        rough = self.blend(glint,self.blend(ox,.31 if torn else self.rough,.818),.27)
        if spar is not None:
            rough = self.blend(spar,rough,.67)
        rough = self.mad(grain,.57,self.add(rough,-.285),clamp=True)
        col,r,m = self.grime(col,rough,metal,self.cloud,self.grit, .45 if chrome else .95)
        # Microscopic scratches are independent of the larger colour islands.
        # Keep the expensive oxidation graph out of Cycles' derivative paths.
        height = self.mad(self.grit,.81 if torn else (.18 if chrome else .46),self.mul(grain,.38))
        self.finish(col,r,m,height,.00011 if chrome else .00047,.61)

    def rubber(self):
        # Rest coordinates keep scuffs attached as the hose shape keys bend.
        rest = self.node("TexCoord","Rest position").outputs['Generated']
        rest = self.vec("MULTIPLY",rest,(.71,.121,.44),"Hose envelope")
        cloud = self.noise(22,2,"Abrasion",rest)
        scuff = self.noise(235,2,"Scuffs",self.vec("MULTIPLY",rest,(.22,1,1)))
        micro = self.noise(940,1,"Mould grain",rest)
        grain = self.blend(self.close,.50,micro)
        sc = self.map(self.mad(self.age,.045,self.mad(self.edge,.08,scuff)),.594,.716)
        col = self.mix(cloud,tint(self.base,.37),tint(self.base,1.56))
        col = self.mix(self.mul(sc,.62),col,(.51,.189,.051) if self.name == 'hose_orange' else (.111,.099,.083),"Scuffed rubber")
        rough = self.mad(grain,.59,self.mad(sc,.14,self.rough-.30))
        col,r,m = self.grime(col,rough,0,cloud,grain,.58)
        height = self.mad(sc,-.35,grain)
        self.finish(col,r,m,height,.000155,.53)

    def decal(self):
        # Transparent only over actual stencil triangles. The substrate shows
        # through chips, so letters keep their correct colour on any paint.
        patch = self.noise(103,2,"Worn lettering")
        grain = self.noise(433,1,"Ink pores")
        score = self.mad(self.age,.035,self.blend(.36,patch,grain))
        alpha = self.map(score,.695,.645,label="Stencil retained")
        col = self.mix(grain,tint(self.base,.65),tint(self.base,1.32))
        r = self.mad(self.recess,.11,self.rough)
        self.finish(col,r,0, **{'Alpha':alpha})

    def glass(self):
        lens = self.name == "glass_lens"
        facing = self.node("LayerWeight", "Optical depth").outputs["Facing"]
        chip = self.noise(245,2,"Etched glass")
        dust = self.map(self.mad(self.age,.064,self.mad(self.recess,.19,chip)),.604,.776)
        col = self.mix(facing,self.base,(.014,.090,.116) if lens else (.338,.298,.198),"Lens edge")
        if lens:
            # The sky's cool gradient reflected inside the objective. The
            # miner's headlamp and lenses are both completely unpowered.
            reflect = self.node("TexCoord","Objective reflection").outputs['Reflection']
            sky = self.map(self.split(reflect)[2],.12,.53)
            # Generated XY stays centred on the local optical axis for any
            # assembly pose. The real iris behind the dome is still visible.
            uvw = reflect.node.outputs["Generated"]
            xy = self.vec("MULTIPLY",uvw,(1,1,0))
            radius = self.vec("DISTANCE",xy,(.50,.50,0),"Objective radius")
            iris = self.ramp(radius,"Pupil / retaining rings / iris",[
                (.12,(.002,.006,.009)),(.148,(.004,.013,.021)),
                (.165,(.025,.111,.147)),(.206,(.010,.048,.058)),
                (.216,(.001,.004,.007)),(.238,(.001,.005,.009)),
                (.254,(.059,.159,.187)),(.306,(.021,.074,.099)),
                (.334,(.004,.017,.023)),(.36,(.004,.012,.015)),
                (.381,(.062,.169,.206)),(.453,(.024,.077,.094)),(.487,(.003,.011,.014))])
            col = self.mix(.88,col,iris,"Iris under glass")
            col = self.mix(self.mul(sky,.42),col,(.143,.303,.359),"Reflected sky")
        col = self.mix(self.mul(dust,.5),col,(.139,.103,.073),"Fine dust")
        r = self.mad(dust,.29,self.mad(self.age,.072,self.rough))
        self.finish(col,r,self.metal, **{'Coat Weight':.48,'Coat Roughness':.082,'IOR':1.492,
                   'Transmission Weight': .38 if lens else .55})

    def soil(self):
        p = self.noise(31,3,"Packed dirt")
        q = self.noise(209,2,"Crumb")
        fine = self.blend(self.close,.5,self.noise(622,1,"Mineral grit"))
        col = self.ramp(self.blend(.30,p,q),"Earth and clay",[
            (.29,(.024,.014,.010)),(.49,self.base),(.625,(.164,.107,.057)),(.74,(.253,.188,.103))])
        col,r,m = self.grime(col,.90,0,p,fine)
        self.finish(col,r,m,self.mad(fine,.30,q),.002,.70)


def build(stage=False):
    start = time.perf_counter()
    scene = rc.reset("REFUGE | 07 surfaces")
    for name in FINISHES:
        obj = Surface(name)
        print(obj.mat.name, len(obj.tree.nodes), "nodes", flush=True)
    scene.frame_set(1)
    # No production cameras, stand-ins, render settings or geometry travel
    # with these materials. rc.fix_duplicates() remaps the single CTRL.
    bpy.context.preferences.filepaths.save_version = 0
    target = HERE / ('tests/candidate.blend' if stage else 'out/materials.blend')
    if '--draft' in sys.argv:
        target = HERE/'tests/tuning.blend'
    target.parent.mkdir(parents=True,exist_ok=True)
    temp = target.with_name("S7_build.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(temp), compress=True, check_existing=False)
    os.replace(temp,target)
    print("S7 BUILD",target,"seconds",round(time.perf_counter()-start,3))


if __name__ == "__main__":
    build('--stage' in sys.argv)
