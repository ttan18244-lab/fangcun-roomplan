"""Render a RoomPlan GLB in Blender Cycles.

blender -b -t 8 --factory-startup --python-exit-code 1 -P studio.py --
    INPUT.glb OUTPUT.jpg WIDTH SAMPLES [eyeX,eyeY,eyeZ,atX,atY,atZ,vfov]

Positions use RoomPlan metres with Y up. Runs in a disposable Blender process.
"""
import math
import os
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
os.environ.setdefault("OPTIX_CACHE_PATH", str(HERE))


def device(scene):
    """OptiX if available. All preference changes are process-local."""
    requested = os.environ.get("ROOMPLAN_DEVICE", "AUTO").upper()
    pref = bpy.context.preferences.addons["cycles"].preferences
    for engine in ("OPTIX", "CUDA"):
        if requested not in ("AUTO", engine):
            continue
        try:
            pref.compute_device_type = engine
            available = pref.get_devices_for_type(engine)
            for dev in available:
                dev.use = dev.type == engine
            selected = [d.name for d in available if d.use]
            if selected:
                print(f"RoomPlan Cycles GPU: {engine} / {selected}", flush=True)
                scene.cycles.device = "GPU"
                return
        except Exception as exc:
            print(engine, str(exc))
    print("RoomPlan Cycles CPU", flush=True)
    scene.cycles.device = "CPU"


def settings(scene, width, samples, filename):
    scene.render.engine = "CYCLES"
    device(scene)
    cycles = scene.cycles
    cycles.samples = samples
    cycles.max_bounces = 7
    cycles.diffuse_bounces = 5
    cycles.glossy_bounces = 3
    cycles.transmission_bounces = 8
    cycles.transparent_max_bounces = 16
    cycles.use_light_tree = True
    cycles.use_adaptive_sampling = samples > 32
    cycles.adaptive_min_samples = min(samples, 16)
    cycles.adaptive_threshold = 0.007
    cycles.caustics_reflective = False
    cycles.caustics_refractive = False
    cycles.blur_glossy = .65
    cycles.sample_clamp_indirect = 6.
    cycles.seed = 172
    cycles.use_denoising = True
    cycles.denoiser = "OPENIMAGEDENOISE"
    cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    cycles.denoising_prefilter = "ACCURATE"
    cycles.denoising_use_gpu = False
    cycles.pixel_filter_type = "BLACKMAN_HARRIS"
    cycles.filter_width = 1.3
    render = scene.render
    render.resolution_x = width
    render.resolution_y = round(width * 9 / 16)
    render.resolution_percentage = 100
    render.image_settings.file_format = "PNG" if filename.suffix.lower()==".png" else "JPEG"
    render.image_settings.color_mode = "RGB"
    render.image_settings.quality = 96
    render.filepath = str(filename)
    render.use_file_extension = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = float(os.environ.get("ROOMPLAN_EV", "0.0"))


def camera(scene, view):
    x, y, z, a, b, c, vfov = view
    eye, target = Vector((x, -z, y)), Vector((a, -c, b))
    lens = bpy.data.cameras.new("RoomPlan Architectural")
    cam = bpy.data.objects.new("Camera", lens)
    scene.collection.objects.link(cam)
    cam.location = eye
    direction = target - eye
    aspect = scene.render.resolution_x / scene.render.resolution_y
    lens.sensor_fit = 'HORIZONTAL'
    lens.sensor_width = 36
    lens.lens = 18 / (math.tan(math.radians(vfov) * .5) * aspect)
    lens.clip_start = .025
    lens.clip_end = 100
    # Use a shift lens for upright architectural verticals.
    if abs(direction.normalized().z) < .42:
        slope = direction.z / math.hypot(direction.x, direction.y)
        lens.shift_y = slope * lens.lens / 36.
        direction.z = 0
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    lens.dof.use_dof = True
    lens.dof.aperture_fstop = 6.3 if vfov >= 45 else 2.8
    lens.dof.focus_distance = max(.25, direction.length * .89)
    lens.dof.aperture_blades = 9
    scene.camera = cam


def exterior(scene):
    """Keep background HDRI exposure independent from interior daylight."""
    world = bpy.data.worlds.new("RoomPlan exterior")
    scene.world = world
    world.use_nodes = True
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    base = nodes.get('Background')
    base.inputs["Color"].default_value = (.76, .85, 1., 1.)
    base.inputs["Strength"].default_value = .55
    # Fallback CC0 forest panorama distributed with Blender, Greg Zaal / Poly Haven.
    image = Path(os.environ.get("ROOMPLAN_SKY", HERE.parent/"maps"/"skies.hdr"))
    if not image.is_file():
        image = Path(bpy.utils.system_resource("DATAFILES", path="studiolights/world")) / "forest.exr"
    if image.is_file():
        env = nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(image))
        env.interpolation = "Cubic"
        texcoord = nodes.new("ShaderNodeTexCoord")
        mapping = nodes.new("ShaderNodeMapping")
        mapping.inputs['Rotation'].default_value[2] = 2.25
        link(texcoord.outputs["Generated"], mapping.inputs["Vector"])
        link(mapping.outputs[0], env.inputs[0])
        bias = nodes.new("ShaderNodeVectorMath")
        bias.operation = 'ADD'
        bias.inputs[1].default_value = (.032, .039, .048)
        link(env.outputs[0], bias.inputs[0])
        key = nodes.new("ShaderNodeBackground")
        link(bias.outputs[0], key.inputs[0])
        key.inputs[1].default_value = 24.
        path = nodes.new("ShaderNodeLightPath")
        mix = nodes.new("ShaderNodeMixShader")
        link(path.outputs["Is Camera Ray"], mix.inputs[0])
        link(base.outputs[0], mix.inputs[1])
        link(key.outputs[0], mix.inputs[2])
        link(mix.outputs[0], nodes.get('World Output').inputs[0])
    else:
        base.inputs["Strength"].default_value = 2.


def light(scene, name, kind, position, color, watts, direction=None):
    data = bpy.data.lights.new(name, kind)
    data.color, data.energy = color, watts
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    if direction is not None:
        obj.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    return data


def bounds(obj):
    coords = [obj.matrix_world @ Vector(p) for p in obj.bound_box]
    lo, hi = [Vector(f(coord) for coord in zip(*coords)) for f in (min, max)]
    return (hi + lo) * .5, hi - lo


def keyname(name):
    return re.sub(r'\.\d+$', '', name).casefold()


def adapt_materials():
    """Flat architectural glazing, frosted shades and slight surface relief."""
    for mat in list(bpy.data.materials):
        if not mat.node_tree:
            continue
        name = keyname(mat.name)
        nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
        bsdf = next((n for n in nodes if n.type=="BSDF_PRINCIPLED"), None)
        out = next((n for n in nodes if n.type=="OUTPUT_MATERIAL"), None)
        if bsdf is None or out is None:
            continue
        if name in ("glass", "windowglass", "窗玻璃"):
            # Thin dielectric approximation avoids four refractive bounces
            # through the pane, and lets direct sunlight cross the glass.
            trans = nodes.new("ShaderNodeBsdfTransparent")
            trans.inputs[0].default_value = (.978, .988, .996, 1)
            link(trans.outputs[0], out.inputs["Surface"])
        elif name.startswith(("lampshade", "desklight")):
            bsdf.inputs["Emission Color"].default_value = (1., .59, .255, 1.)
            bsdf.inputs["Emission Strength"].default_value = 4.8 if name.startswith("lampshade") else 8.
        elif name.startswith(("drapes","sheer")):
            # Scatter daylight through linen while preserving the sewn folds.
            trans = nodes.new("ShaderNodeBsdfTranslucent")
            trans.inputs["Color"].default_value = (.90, .865, .795, 1)
            mix = nodes.new("ShaderNodeMixShader")
            mix.inputs[0].default_value = .38
            link(bsdf.outputs[0], mix.inputs[1])
            link(trans.outputs[0], mix.inputs[2])
            veil = nodes.new("ShaderNodeMixShader")
            veil.inputs[0].default_value = .23
            link(mix.outputs[0], veil.inputs[1])
            link(nodes.new("ShaderNodeBsdfTransparent").outputs[0], veil.inputs[2])
            link(veil.outputs[0], out.inputs["Surface"])
        elif any(k in name for k in ("cloth", "fabric", "rug", "linen", "plaster", "wall", "paint", "wood", "oak", "stone", "floor")):
            cloth = any(k in name for k in ("cloth", "fabric", "rug", "linen"))
            if cloth:
                bsdf.inputs["Sheen Weight"].default_value = .18
                bsdf.inputs["Sheen Roughness"].default_value = .72
            if not cloth or bsdf.inputs["Normal"].is_linked:
                continue
            tex = nodes.new("ShaderNodeTexCoord")
            noise = nodes.new("ShaderNodeTexNoise")
            link(tex.outputs["Object"], noise.inputs["Vector"])
            noise.inputs["Scale"].default_value = 470 if cloth else 235
            noise.inputs["Detail"].default_value = 1.8
            bump = nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = .29 if cloth else .14
            bump.inputs["Distance"].default_value = .0006
            link(noise.outputs["Fac"], bump.inputs["Height"])
            link(bump.outputs[0], bsdf.inputs["Normal"])


def lighting(scene):
    openings, shades = [], []
    for obj in tuple(scene.objects):
        if obj.type == "LIGHT":
            # Rebuild scene lighting with radiometric units.
            obj.hide_render = True
        if obj.type != "MESH":
            continue
        names = {keyname(m.name) for m in obj.data.materials if m}
        names.add(keyname(obj.name))
        if names & {"glass", "windowglass", "窗玻璃"}:
            center, size = bounds(obj)
            if size.z > .24 and min(size.x,size.y) < .24:
                openings.append((center, size))
        elif any(n.startswith(("lampshade", "bedside glow", "desklight", "desk glow")) for n in names):
            p, size = bounds(obj)
            if max(size)<.45:
                shades.append((p, size, any(n.startswith(("desklight", "desk glow")) for n in names)))
        elif re.search(r"contact.?shadow|ambient.?shadow|ground.?shadow", obj.name.casefold()):
            obj.hide_render = True
    print(f"RoomPlan: {len(openings)} glazing panels, {len(shades)} practical lights.", flush=True)
    if openings:
        main_pos, main_dim = max(openings, key=lambda it:max(it[1].x,it[1].y)*it[1].z)
        if main_dim.x > main_dim.y:
            sun_dir = (-.54,-1. if main_pos.y > -.28 else 1.,-.69)
        else:
            sun_dir = (1. if main_pos.x < .28 else -1.,-.21,-.47)
        sun = light(scene,"Afternoon", "SUN", (1.5, 4., 5.), (1., .815, .598), 8., sun_dir)
        sun.angle = math.radians(1.7)
    else:
        ceiling = [bounds(o) for o in scene.objects if o.type=="MESH" and o.parent and keyname(o.parent.name)=="ceiling"]
        if ceiling:
            center, dim = max(ceiling, key=lambda it:it[1].x*it[1].y)
            center.z -= .08 + dim.z/2
            fill = light(scene,"Soft ceiling light", "AREA", center, (1.,.865,.735), 6*dim.x*dim.y, (0,0,-1))
            fill.shape, fill.size, fill.size_y = 'RECTANGLE', dim.x*.5, dim.y*.5
    for center, dim in openings:
        if dim.x > dim.y:
            inward = Vector((0, -1 if center.y > -.28 else 1, 0))
        else:
            inward = Vector((1 if center.x < .28 else -1, 0, 0))
        width = max(dim.x, dim.y)
        sky = light(scene,"Sky", "AREA", center-inward*.087, (.72,.837,1.), 43*width*dim.z, inward)
        sky.shape = "RECTANGLE"
        sky.size, sky.size_y = width*.94, dim.z*.96
        sky.specular_factor = .35
    for pos, dim, desk in shades:
        pos.z -= dim.z * .55 + .008
        data = light(scene, "Reading lamp", "POINT", pos, (1.,.49,.165), .65 if desk else 1.5)
        data.shadow_soft_size = .05


def main(argv):
    source, destination = map(lambda p: Path(p).resolve(), argv[:2])
    if not source.is_file():
        raise FileNotFoundError(source)
    width, samples = map(int, argv[2:4])
    view = tuple(map(float, argv[4].split(","))) if len(argv)>4 and not argv[4].startswith("--") else (2.70,1.16,3.91,2.12,.81,.22,55.)
    if len(view)!=7 or not 0<view[-1]<180:
        raise ValueError("Expected eyeX,eyeY,eyeZ,targetX,targetY,targetZ,verticalFOV")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    settings(scene, width, samples, destination)
    bpy.ops.import_scene.gltf(filepath=str(source), import_shading="NORMALS", import_pack_images=False)
    bpy.context.view_layer.update()
    print("RoomPlan materials:", [m.name for m in bpy.data.materials], flush=True)
    adapt_materials()
    exterior(scene)
    lighting(scene)
    camera(scene, view)
    bpy.ops.render.render(write_still=True)
    if not destination.is_file() or destination.stat().st_size < 100:
        raise RuntimeError(f"Render failed: {destination}")
    print(f"RoomPlan saved {destination} ({width}px, {samples} samples)")


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--")+1:])
