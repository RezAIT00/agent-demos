"""Offline edge and crevice masks for REFUGE. Blender 5.2, no operators or context.

Call bake_wear(obj) on a finished object-mode mesh, ideally after modelling
bevels and before adding deformation. Mesh topology, positions, shape keys
and normals are left alone. Safe to call again. Returns the 'wear' layer or
None on empties/curves. Stored in linear space, per face corner.
"""
import numpy as np


def _read(collection, member, width=1, dtype=np.int32):
    out = np.empty(len(collection) * width, dtype=dtype)
    collection.foreach_get(member, out)
    return out if width == 1 else out.reshape(-1, width)


def bake_wear(obj):
    """Red = exposed edge, green = recess. A single, vectorized dihedral pass."""
    if obj is None or obj.type != 'MESH':
        return None
    me = obj.data
    n = len(me.loops)
    if not n:
        return None
    p = _read(me.vertices, 'co', 3, np.float32)
    # Distances are in metres. Rotation and translation cancel.
    p *= np.abs(np.asarray(obj.scale, dtype=np.float32))
    start = _read(me.polygons, 'loop_start')
    end = np.empty_like(start)
    end[:-1] = start[1:] - 1
    end[-1] = n - 1
    loops = np.arange(n, dtype=np.int32)
    after, before = loops + 1, loops - 1
    after[end], before[start] = start, end
    face = np.repeat(np.arange(len(start), dtype=np.int32), end - start + 1)
    verts = _read(me.loops, 'vertex_index')
    edges = _read(me.loops, 'edge_index')
    v = p[verts]
    e = v[after] - v
    # Area normals recomputed in scaled local space. Stable on warped quads.
    cross = np.cross(v - v[start][face], e)
    normals = np.add.reduceat(cross, start)
    area2 = np.linalg.norm(normals, axis=1)
    normals /= np.maximum(area2[:, None], 1e-15)
    lengths = np.linalg.norm(e, axis=1)
    # For two incident loops their sum minus the current index finds its twin.
    counts = np.bincount(edges)[edges]
    twin = np.bincount(edges, weights=loops)[edges].astype(np.int32) - loops
    twin[counts != 2] = loops[counts != 2]
    a, b = normals[face], normals[face[twin]]
    orientation = np.einsum('ij,ij->i', np.cross(a, b), e)
    # sin(half angle) response avoids acos and suppresses smooth cylinders.
    bend = np.linalg.norm(a - b, axis=1) * 0.5
    weight = np.clip((bend - 0.056) * 4.55, 0, 1)
    # A whole rectangular plate must not be treated like a bevel. Use the
    # breadth normal to *this* edge, so narrow bevel ribbons get full weight.
    breadth = area2[face] / np.maximum(lengths, 1e-8)
    scale = np.minimum(1.0, 0.008 / np.maximum(breadth, 1e-8))
    exposure = np.where(counts == 1, 0.82, weight * (orientation > 0))
    recess = weight * (orientation < 0)
    result = np.zeros((n, 4), dtype=np.float32)
    for i, strength in enumerate((exposure, recess)):
        edge = strength * (0.11 + 0.89 * scale)
        edge[lengths < 1e-8] = 0
        result[:, i] = np.maximum(edge, edge[before])
    result[:, 3] = 1
    layer = me.attributes.get('wear')
    if layer and (layer.domain != 'CORNER' or layer.data_type != 'FLOAT_COLOR'):
        me.attributes.remove(layer)
        layer = None
    if layer is None:
        layer = me.color_attributes.new(name='wear', type='FLOAT_COLOR', domain='CORNER')
    layer.data.foreach_set('color', result.ravel())
    me.update()
    return layer
