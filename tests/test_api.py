from datetime import datetime, timedelta
from unittest import TestCase
from unittest.mock import patch

from kyk_yapay_zeka import ISTANBUL, app, forecast_times


class ForecastTests(TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_invalid_queries_return_json_errors(self):
        for url in (
            "/api/tahmin?saat=nan",
            "/api/tahmin?saat=inf",
            "/api/tahmin?saat=24",
            "/api/tahmin?hafta_sonu=2",
            "/api/tahminler?tesis=unknown",
            "/api/tahminler?menu=no",
        ):
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 400)
                self.assertIn("error", response.json)

    def test_facility_boundaries(self):
        for name, hour, closed in (
            ("Yemekhane", "12.5", True),
            ("Yemekhane", "16", False),
            ("Kantin", "0.5", False),
            ("Kantin", "1", True),
            ("Çamaşırhane", "22", True),
        ):
            with self.subTest(facility=name, hour=hour):
                response = self.client.get("/api/tahmin", query_string={"tesis": name, "saat": hour})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json["is_closed"], closed)
                density = response.json["tahmini_yogunluk"]
                self.assertTrue(0 <= density <= 100)
                if closed:
                    self.assertEqual(density, 0)

    def test_forecast_slots_and_weekend_rollover(self):
        friday = datetime(2026, 12, 4, 23, 40, tzinfo=ISTANBUL)
        expected = [friday + timedelta(minutes=20 * index) for index in range(6)]
        self.assertEqual(forecast_times(friday), expected)

        with patch("kyk_yapay_zeka.datetime") as clock, patch("kyk_yapay_zeka.predict") as predict:
            clock.now.return_value = friday
            predict.return_value = [{"is_closed": False, "tahmini_yogunluk": 35}] * 6
            response = self.client.get("/api/tahminler?tesis=Kantin&sinav=1")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        forecasts = response.json["tahminler"]
        self.assertEqual([item["zaman"] for item in forecasts], [time.isoformat() for time in expected[1:]])
        facility, slots, exams, menu = predict.call_args.args
        self.assertEqual(facility, "Kantin")
        self.assertEqual([weekend for _, weekend in slots], [False, True, True, True, True, True])
        self.assertTrue(exams)
        self.assertFalse(menu)

    def test_built_frontend_is_served(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"YurtPlan", response.data)
        response.close()
