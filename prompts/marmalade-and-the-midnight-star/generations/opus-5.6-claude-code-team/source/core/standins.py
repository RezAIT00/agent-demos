"""Stand-ins for assets that do not exist yet: correct size, name, colours, skeleton, controls. Nobody waits for anybody.

    col = standins.build("CHR_marmalade")      a collection CHR_marmalade, not yet linked to the scene; its root object has ["film_root"]
"""
import bpy

from . import registry


def build(asset_id, quality="proxy"):
    a = registry.get(asset_id)
    old = bpy.data.collections.get(asset_id)
    if old:
        bpy.data.collections.remove(old)
    col = bpy.data.collections.new(asset_id)
    if a.is_character:
        from . import standin_cast
        root = (standin_cast.build_biped if a.kind == "biped" else standin_cast.build_quadruped)(asset_id, a, col)
    else:
        from . import standin_world
        root = standin_world.build(asset_id, a, col)
    if root is not None:
        root["film_root"] = asset_id
    col["film_standin"] = True
    return col
