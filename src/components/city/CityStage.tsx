import { lazy, Suspense, useEffect, useState } from 'react';
import type { CityLayout } from '../../data/layout';
import type { JapaneseBuildingData } from '../../data/japanese/pick';
import type { MushroomData } from '../../data/mushrooms/pick';
import { chooseMap, detectQuality, DETAIL_EVENT, pinDetail, RUNG_EVENT, statsWanted, type DetailChoice, type Mode, type Quality } from '../../lib/quality';
import { detectFx } from '../../lib/fx';
import { routeOf } from '../../lib/url';

// three.js is only downloaded when the device gets the 3D city.
const CityScene = lazy(() => import('./CityScene'));

declare global {
  interface Window {
    /** '3d' | 'low', restored onto <html data-quality> after page swaps. */
    __cityTier?: Mode;
    /** 'on' | 'off' while the cinematic pass is being compared; restored onto <html> after page swaps. */
    __cityFx?: string;
  }
}

function currentRoute(): string {
  return routeOf(location.pathname) + location.hash;
}

function setMode(m: Mode) {
  window.__cityTier = m;
  document.documentElement.dataset.quality = m;
  window.dispatchEvent(new Event(RUNG_EVENT));
}

/**
 * Persistent 3D island (transition:persist in Base.astro): mounted once and kept
 * alive across page navigations, so the camera can fly between routes instead of
 * reloading the city.
 */
export default function CityStage({ layout, japanese, mushrooms }: { layout: CityLayout; japanese: JapaneseBuildingData; mushrooms: MushroomData }) {
  const [quality, setQuality] = useState<Quality | null>(null);
  const [fx, setFx] = useState(false);
  const [stats, setStats] = useState(false);
  const [route, setRoute] = useState<string>('');

  useEffect(() => {
    const q = detectQuality();
    setMode(q.mode);
    setQuality(q);
    const f = detectFx();
    if (f.comparing) {
      window.__cityFx = f.on ? 'on' : 'off';
      document.documentElement.dataset.fx = window.__cityFx;
    }
    setFx(f.on);
    setStats(statsWanted());
    setRoute(currentRoute());

    // The detail picker (Hud.astro): pin a rung, the 2D map, or back to auto, live.
    const onDetail = (e: Event) => {
      pinDetail((e as CustomEvent<DetailChoice>).detail);
      const next = detectQuality();
      setMode(next.mode);
      setQuality(next);
    };
    window.addEventListener(DETAIL_EVENT, onDetail);

    const onLoad = () => setRoute(currentRoute());
    document.addEventListener('astro:page-load', onLoad);
    window.addEventListener('hashchange', onLoad);
    return () => {
      document.removeEventListener('astro:page-load', onLoad);
      window.removeEventListener('hashchange', onLoad);
      window.removeEventListener(DETAIL_EVENT, onDetail);
    };
  }, []);

  if (!quality || quality.mode === 'low') return null;
  // The slow-device offer: drop the 3D city for the 2D map, for good on this device.
  const toMap = () => {
    chooseMap();
    setMode('low');
    setQuality({ ...quality, mode: 'low' });
  };
  return (
    <Suspense fallback={null}>
      <CityScene layout={layout} japanese={japanese} mushrooms={mushrooms} route={route} quality={quality} fx={fx} stats={stats} onChooseMap={toMap} />
    </Suspense>
  );
}
