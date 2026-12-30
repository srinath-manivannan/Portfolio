"""Read mesh attributes from an uncompressed GLB (no third-party code besides numpy)."""
import json, struct
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}

class Glb:
    def __init__(self, path):
        data = open(path, "rb").read()
        jlen, _ = struct.unpack_from("<I4s", data, 12)
        self.json = json.loads(data[20:20 + jlen])
        self.bin = data[20 + jlen + 8:]

    def accessor(self, idx):
        a = self.json["accessors"][idx]
        bv = self.json["bufferViews"][a["bufferView"]]
        dt = np.dtype(CT[a["componentType"]])
        n = NC[a["type"]]
        start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = bv.get("byteStride") or dt.itemsize * n
        if stride == dt.itemsize * n:
            arr = np.frombuffer(self.bin, dtype=dt, count=a["count"] * n, offset=start).reshape(a["count"], n)
        else:
            raw = np.frombuffer(self.bin, dtype=np.uint8, count=stride * (a["count"] - 1) + dt.itemsize * n, offset=start)
            idxs = (np.arange(a["count"])[:, None] * stride + np.arange(dt.itemsize * n)[None, :]).ravel()
            arr = raw[idxs].view(dt).reshape(a["count"], n)
        return arr.astype(np.float64) if dt == np.float32 else arr

    def primitive(self, mesh_name):
        for m in self.json["meshes"]:
            if m.get("name") == mesh_name:
                p = m["primitives"][0]
                return {k: self.accessor(v) for k, v in p["attributes"].items()} | {"indices": self.accessor(p["indices"]).ravel()}
        raise KeyError(mesh_name)
