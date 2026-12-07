# YurtPlan

YurtPlan, öğrencilerin yemekhane, kantin ve çamaşırhane ziyaretlerini planlamasına yardımcı olan bir yoğunluk tahmin paneli. Random Forest modeli, seçilen tesis için şu anki tahmini ve 20 dakika arayla beş gelecek tahminini hesaplar. Panel, tesisin açık olduğu tahmin aralığında en düşük yoğunluk beklenen saati önerir.

![YurtPlan masaüstü görünümü](docs/dashboard.png)

## Özellikler

- Üç tesis için doluluk tahmini, örnek çalışma saatleri ve ziyaret önerisi
- Sınav haftası ve yemek menüsü senaryoları
- Türkiye saatine göre tahminler ve hafta içi/hafta sonu ayrımı
- Mobil uyumlu arayüz, klavyeyle tesis seçimi ve bağlantı hatalarında yeniden deneme

## Yerelde çalıştırma

Python 3.12 ve Node.js 22 veya üzeri gerekir. Komutları proje klasöründe çalıştırın.

**1. API'yi başlatın** (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe kyk_yapay_zeka.py
```

macOS ve Linux'ta sanal ortam yorumlayıcısı `.venv/bin/python` yolundadır.

**2. Ayrı bir terminalde web arayüzünü başlatın**

```sh
npm ci
npm run dev
```

Vite'ın terminalde gösterdiği adresi açın. Vite, API isteklerini yereldeki Flask sunucusuna yönlendirir. Derlenmiş arayüzü denemek için `npm run build` komutunu çalıştırın ve Flask açıkken [localhost:5000](http://127.0.0.1:5000) adresini açın.

## Model ve veri

Modelin girdileri tesis, saat, hafta sonu, sınav haftası ve popüler menü durumudur. Eylül 2025–Nisan 2026 arasındaki sentetik eğitim örnekleri, tesislerin çalışma saatleri ve örnek talep kuralları kullanılarak üretilir. Eğitim, ilk açık saat tahmini istendiğinde yapılır ve model süreç belleğinde tutulur.

Mayıs 2026 için üretilen ayrı sentetik değerlendirme kümesinde modelin ortalama mutlak hatası (MAE), 2.697 örnekte **5,33 yüzde puanı**. Bu sonuç modelin simülasyonu ne kadar iyi öğrendiğini ölçer. Gerçek yurt performansını değerlendirmek için gerçek doluluk ölçümleri gerekir.

```sh
python occupancy_model.py
```

## API

| Uç nokta | Parametreler | Yanıt |
| --- | --- | --- |
| `GET /api/tahminler` | `tesis`, `sinav`, `menu` | Çalışma saatleriyle birlikte bir güncel ve beş gelecek tahmini |
| `GET /api/tahmin` | `tesis`, `saat`, `hafta_sonu`, `sinav`, `menu` | Verilen saat için yoğunluk ve kapalı bilgisi |

Tesis adları `Yemekhane`, `Kantin` ve `Çamaşırhane`. Saat ondalık biçimde iletilir (örneğin `18.5` değeri 18:30'dur). Senaryo parametreleri `0` veya `1` alır. Geçersiz parametreler `400` durumuyla ve JSON hata mesajıyla döner.

## Yapı ve kontroller

| Konum | Sorumluluk |
| --- | --- |
| `src/app` | React ve TypeScript ile panel ve API istemcisi |
| `kyk_yapay_zeka.py` | Flask API'si, istek doğrulama ve derlenmiş arayüzün sunulması |
| `occupancy_model.py` | Sentetik veri üretimi, scikit-learn modeli ve değerlendirme |
| `tests` | API, çalışma saatleri ve gece yarısı geçişi kontrolleri |

```sh
npm run typecheck
npm run build
python -m unittest discover -s tests
```

GitHub Actions bu kontrolleri her gönderimde ve pull request'te çalıştırır.

## English summary

YurtPlan is a Turkish-language dashboard that forecasts occupancy at three student dorm facilities using a Random Forest model. It shows current and upcoming predictions, highlights the quietest upcoming opening slot, and lets users explore exam-week and dining-menu scenarios. The demo uses simulated occupancy data.
