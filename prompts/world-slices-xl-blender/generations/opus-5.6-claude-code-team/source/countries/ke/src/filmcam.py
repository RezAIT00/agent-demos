"""camera and sun of the frozen flight, seen from one country's own file"""
import os, json, math; from mathutils import Quaternion, Vector
R = r"{{FOLDER}}"; CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); FL = json.load(open(R + "/flight/flight_scene.json"))
def view(cc, f):
    """scene frame -> (camera matrix, lens, sun azimuth, sun elevation), azimuth clockwise from the country's +Y"""
    e = FL[int(f)-1]; w = e["wedges"][CC.index(cc)]; q = Quaternion(w[3:7]); qi = q.inverted(); c = e["cam"]; M = (qi @ Quaternion(c[3:7])).to_matrix().to_4x4(); M.translation = qi @ (Vector(c[:3]) - Vector(w[:3])); return M, c[7], (e["sun_az"] + math.degrees(2*math.atan2(q.z, q.w))) % 360, e["sun_el"]
