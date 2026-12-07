"""Flask API and production-build entry point."""

from datetime import datetime, timedelta
from math import isfinite
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import Flask, jsonify, request, send_from_directory

from occupancy_model import OPENING_HOURS, hour_at, predict

DIST = Path(__file__).resolve().parent / "dist"
ISTANBUL = ZoneInfo("Europe/Istanbul")
app = Flask(__name__, static_folder=None)
app.json.ensure_ascii = False


def facility_from_query() -> str:
    facility = request.args.get("tesis", "Yemekhane")
    if facility not in OPENING_HOURS:
        raise ValueError("Geçerli bir tesis seçin.")
    return facility


def flag(name: str, default: str = "0") -> bool:
    value = request.args.get(name, default)
    if value not in {"0", "1"}:
        raise ValueError(f"{name} parametresi 0 veya 1 olmalıdır.")
    return value == "1"


@app.get("/api/tahmin")
def single_prediction():
    try:
        facility = facility_from_query()
        weekend, exams, popular = flag("hafta_sonu"), flag("sinav"), flag("menu", "1")
        raw_hour = request.args.get("saat", "19")
        try:
            hour = float(raw_hour)
        except ValueError:
            hour = float("nan")
        if not isfinite(hour) or not 0 <= hour < 24:
            raise ValueError("saat parametresi 0 ile 24 arasında olmalıdır (24 hariç).")
    except ValueError as error:
        return jsonify(error=str(error)), 400

    result = predict(facility, [(hour, weekend)], exams, popular)[0]
    return jsonify(tesis=facility, saat=hour, **result)


def forecast_times(now: datetime) -> list[datetime]:
    first = now.replace(second=0, microsecond=0) + timedelta(minutes=20 - now.minute % 20)
    return [now, *(first + timedelta(minutes=20 * index) for index in range(5))]


@app.get("/api/tahminler")
def forecast():
    try:
        facility = facility_from_query()
        exams, popular = flag("sinav"), flag("menu")
    except ValueError as error:
        return jsonify(error=str(error)), 400

    now = datetime.now(ISTANBUL)
    times = forecast_times(now)
    results = predict(
        facility,
        [(hour_at(instant), instant.weekday() >= 5) for instant in times],
        exams,
        popular,
    )
    predictions = [
        {"zaman": instant.isoformat(timespec="seconds"), **result}
        for instant, result in zip(times, results)
    ]
    response = jsonify(
        tesis=facility,
        saat_dilimi=ISTANBUL.key,
        acilis_saatleri=OPENING_HOURS[facility],
        simdi=predictions[0],
        tahminler=predictions[1:],
    )
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/")
def dashboard():
    if not (DIST / "index.html").is_file():
        return "Önce npm run build komutuyla arayüzü derleyin veya npm run dev çalıştırın.", 503
    return send_from_directory(DIST, "index.html")


@app.get("/assets/<path:filename>")
def built_asset(filename: str):
    return send_from_directory(DIST / "assets", filename)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
