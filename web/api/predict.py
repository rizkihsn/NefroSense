"""Gaussian Naive Bayes untuk Vercel Serverless Function (tanpa dependensi)."""
import json
import math
from http.server import BaseHTTPRequestHandler
from pathlib import Path

M = json.loads(Path(__file__).with_name("model.json").read_text())


def predict(data):
    x, kosong = [], []
    for f in M["features"]:
        v = data.get(f)
        if v is None or str(v).strip() == "":
            v = M["fill"][f]
            kosong.append(f)
        if f in M["num_cols"]:
            try:
                v = float(v)
            except (TypeError, ValueError):
                raise ValueError(f"{f} harus berupa angka")
            if not math.isfinite(v) or v < 0:
                raise ValueError(f"{f} harus angka positif")
            x.append((v - M["mean"][f]) / M["scale"][f])
        else:
            pilihan = M["categories"][f]
            if v not in pilihan:
                raise ValueError(f"{f} harus salah satu dari {pilihan}")
            x.append(pilihan.index(v))
    if len(kosong) == len(M["features"]):
        raise ValueError("Isi minimal satu data pasien")

    suku = [[-0.5 * (math.log(2 * math.pi * s) + (xi - t) ** 2 / s)
             for xi, t, s in zip(x, M["theta"][k], M["var"][k])] for k in (0, 1)]
    skor = [math.log(M["prior"][k]) + sum(suku[k]) for k in (0, 1)]
    puncak = max(skor)
    e = [math.exp(s - puncak) for s in skor]
    proba = [v / sum(e) for v in e]
    pengaruh = sorted(
        ((f, suku[1][i] - suku[0][i]) for i, f in enumerate(M["features"]) if f not in kosong),
        key=lambda t: -abs(t[1]))[:5]
    return {
        "label": "ckd" if proba[1] > proba[0] else "notckd",
        "proba": {"notckd": proba[0], "ckd": proba[1]},
        "pengaruh": [{"fitur": f, "nilai": round(v, 3)} for f, v in pengaruh],
        "kosong": kosong,
    }


class handler(BaseHTTPRequestHandler):
    def _kirim(self, kode, isi):
        body = json.dumps(isi).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= 10000:
                raise ValueError("Ukuran data tidak valid")
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict):
                raise ValueError("Format data tidak valid")
            self._kirim(200, predict(data))
        except ValueError as ex:
            self._kirim(400, {"error": str(ex)})
