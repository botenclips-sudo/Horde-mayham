"""The stage every creature is rendered on: an empty scene, lights, a camera, Cycles."""
import os

import bpy
from mathutils import Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def aim(ob, loc, target):
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return ob


def cycles(rx, ry, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 8
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = os.environ.get('LOOK', 'AgX - Punchy')
    return sc


def light(kind, name, loc, target, energy, size=1.0, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = energy, color
    if kind == 'AREA':
        d.size = size
    elif kind == 'SUN':
        d.angle = size
    return aim(link(bpy.data.objects.new(name, d)), loc, target)


def world(color, strength):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (*color, 1)
    bg.inputs['Strength'].default_value = strength


def camera(loc, target, lens=85, ortho=None):
    d = bpy.data.cameras.new('cam')
    if ortho:
        d.type, d.ortho_scale = 'ORTHO', ortho
    else:
        d.lens = lens
    cam = aim(link(bpy.data.objects.new('cam', d)), loc, target)
    bpy.context.scene.camera = cam
    return cam


def floor(size):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    return bpy.context.active_object


def shadow_floor(size=20):
    """Only the shadows on it end up in the picture."""
    fl = floor(size)
    fl.is_shadow_catcher = True
    return fl


def studio(rx, ry, samples):
    """A dark room to look at a model from the side."""
    sc = cycles(rx, ry, samples)
    sc.render.film_transparent = False
    world((0.03, 0.035, 0.05), 1.0)
    m = bpy.data.materials.new('floor')
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.025, 0.027, 0.032, 1)
    p.inputs['Roughness'].default_value = 0.6
    floor(80).data.materials.append(m)
    return sc


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
