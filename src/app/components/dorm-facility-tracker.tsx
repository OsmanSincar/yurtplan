import { useEffect, useState } from 'react';
import {
  Activity, AlertCircle, CalendarDays, Clock3, Coffee, Info, RefreshCw,
  TrendingDown, Utensils, WashingMachine,
} from 'lucide-react';
import {
  dateLabel, facilities, getForecast, occupancyStatus, openingLabel, timeLabel,
  type Facility, type Forecast, type Prediction,
} from '../forecast';

const facilityIcons = {
  Yemekhane: Utensils,
  Kantin: Coffee,
  Çamaşırhane: WashingMachine,
};

type ForecastState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: Forecast };

function ForecastRows({ predictions }: { predictions: Prediction[] }) {
  return (
    <ol className="forecast-list">
      {predictions.map((prediction) => {
        const { tone, label } = occupancyStatus(prediction);
        const { zaman, is_closed, tahmini_yogunluk } = prediction;
        return (
          <li className={`forecast-row ${tone}`} key={zaman}>
            <time dateTime={zaman}>{timeLabel(zaman)}</time>
            <div className="bar-track" aria-hidden="true">
              {!is_closed && <span style={{ width: `${tahmini_yogunluk}%` }} />}
            </div>
            <span className="row-value">{is_closed ? '—' : `%${tahmini_yogunluk}`}</span>
            <span className="row-status">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function DormFacilityTracker() {
  const [facility, setFacility] = useState<Facility>('Yemekhane');
  const [exams, setExams] = useState(false);
  const [popularMenu, setPopularMenu] = useState(false);
  const [requestNumber, setRequestNumber] = useState(0);
  const [state, setState] = useState<ForecastState>({ status: 'loading' });
  const menuApplies = facility === 'Yemekhane' && popularMenu;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setState({ status: 'error' });
    }, 15_000);

    getForecast(facility, exams, menuApplies, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: 'ready', data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [facility, exams, menuApplies, requestNumber]);

  function refresh() {
    setState({ status: 'loading' });
    setRequestNumber((number) => number + 1);
  }

  const data = state.status === 'ready' ? state.data : null;
  const current = data?.simdi;
  const status = current ? occupancyStatus(current) : null;
  const best = data?.tahminler.reduce<Prediction | undefined>((quietest, prediction) => {
    if (prediction.is_closed) return quietest;
    return !quietest || prediction.tahmini_yogunluk < quietest.tahmini_yogunluk
      ? prediction
      : quietest;
  }, undefined);

  return (
    <>
      <header className="topbar">
        <div className="shell topbar-content">
          <div className="brand"><span className="brand-icon"><Activity size={21} /></span>YurtPlan</div>
          <span className="demo-mark"><span /> Sentetik veri demosu</span>
        </div>
      </header>

      <main className="shell">
        <section className="intro" aria-labelledby="page-title">
          <div>
            <h1 id="page-title">Tesis yoğunluğu</h1>
            <p>Yurttaki ortak alanları kullanmak için daha sakin saatleri bulun.</p>
          </div>
          {current && (
            <time className="date-label" dateTime={current.zaman}>
              <CalendarDays size={17} aria-hidden="true" />
              {dateLabel.format(new Date(current.zaman))}
            </time>
          )}
        </section>

        <fieldset className="facility-picker">
          <legend>Tesis seçin</legend>
          <div className="facility-options">
            {facilities.map((name) => {
              const Icon = facilityIcons[name];
              return (
                <label className="facility-option" key={name}>
                  <input
                    type="radio" name="facility" value={name} checked={facility === name}
                    onChange={() => {
                      setState({ status: 'loading' });
                      setFacility(name);
                    }}
                  />
                  <Icon size={19} aria-hidden="true" />
                  {name}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="dashboard">
          <div className="main-column">
            <section className="panel current-panel" aria-labelledby="current-title"
              aria-busy={state.status === 'loading'}>
              <div className="panel-heading">
                <div>
                  <h2 id="current-title">Şu anki tahmin</h2>
                  <p>{facility}</p>
                </div>
                <button className="refresh" type="button" onClick={refresh} disabled={state.status === 'loading'}>
                  <RefreshCw size={16} aria-hidden="true" /> Yenile
                </button>
              </div>
              {current && status && (
                <div className={`current-reading ${status.tone}`}>
                  <div className="current-value">
                    <span>{current.is_closed ? 'Kapalı' : `%${current.tahmini_yogunluk}`}</span>
                    <p>{current.is_closed ? 'Tesis çalışma saatleri dışında' : `${status.label} yoğunluk`}</p>
                  </div>
                  <div className="current-meta">
                    <Clock3 size={16} aria-hidden="true" />
                    <time dateTime={current.zaman}>{timeLabel(current.zaman)} · Türkiye saati</time>
                  </div>
                </div>
              )}
              {state.status === 'loading' && <p className="feedback" role="status">Tahmin hazırlanıyor…</p>}
              {state.status === 'error' && (
                <p className="feedback error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  Tahmin servisine ulaşılamadı. Bağlantıyı kontrol edip yeniden deneyin.
                </p>
              )}
            </section>

            <section className="panel" aria-labelledby="forecast-title">
              <div className="panel-heading">
                <div>
                  <h2 id="forecast-title">Yaklaşan saatler</h2>
                  <p>20 dakika arayla beş tahmin</p>
                </div>
                <span className="heading-icon"><Activity size={18} aria-hidden="true" /></span>
              </div>
              {data ? <ForecastRows predictions={data.tahminler} /> : (
                <p className="feedback muted">Tahminler hazır olduğunda burada görünecek.</p>
              )}
            </section>
          </div>

          <aside className="side-column" aria-label="Tahmin ayarları ve ziyaret bilgileri">
            <section className="panel scenario" aria-labelledby="scenario-title">
              <h2 id="scenario-title">Tahmin senaryosu</h2>
              <p>Koşulları değiştirerek etkisini görün.</p>
              <label className="scenario-option">
                <span>Sınav haftası</span>
                <input type="checkbox" checked={exams} onChange={(event) => {
                  setState({ status: 'loading' });
                  setExams(event.target.checked);
                }} />
              </label>
              {facility === 'Yemekhane' && (
                <label className="scenario-option">
                  <span>Popüler yemek menüsü</span>
                  <input type="checkbox" checked={popularMenu} onChange={(event) => {
                    setState({ status: 'loading' });
                    setPopularMenu(event.target.checked);
                  }} />
                </label>
              )}
            </section>

            {data && (
              <>
                <section className="panel suggestion" aria-labelledby="suggestion-title">
                  <span className="heading-icon"><TrendingDown size={20} aria-hidden="true" /></span>
                  <h2 id="suggestion-title">En sakin ziyaret saati</h2>
                  {best ? (
                    <>
                      <time className="suggestion-time" dateTime={best.zaman}>{timeLabel(best.zaman)}</time>
                      <p>Yaklaşan açık saatler içinde tahmini yoğunluk en düşük bu saatte (%{best.tahmini_yogunluk}).</p>
                    </>
                  ) : <p>Tesis, tahmin aralığı boyunca kapalı görünüyor.</p>}
                </section>
                <section className="panel" aria-labelledby="hours-title">
                  <div className="panel-heading">
                    <h2 id="hours-title">Örnek çalışma saatleri</h2>
                    <Clock3 size={17} aria-hidden="true" />
                  </div>
                  <ul className="hours">
                    {data.acilis_saatleri.map(([open, close]) => (
                      <li key={open}>{openingLabel(open)}–{openingLabel(close)}</li>
                    ))}
                  </ul>
                </section>
              </>
            )}
          </aside>
        </div>

        <footer className="footer">
          <Info size={16} aria-hidden="true" />
          Tahminler simüle edilmiş yurt verilerine dayanır. Çalışma saatleri bu demo için tanımlanmıştır.
        </footer>
      </main>
    </>
  );
}
