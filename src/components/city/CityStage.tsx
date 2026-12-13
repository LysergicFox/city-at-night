import { lazy, Suspense, useEffect, useState } from 'react';
import type { CityLayout } from '../../data/layout';
import type { JapaneseBuildingData } from '../../data/japanese/pick';
import type { MushroomData } from '../../data/mushrooms/pick';
import { detectQuality, type QualityTier } from '../../lib/quality';
import { detectFx } from '../../lib/fx';
import { routeOf } from '../../lib/url';

// three.js is only downloaded when the device gets a 3D tier.
const CityScene = lazy(() => import('./CityScene'));

declare global {
  interface Window {
    __cityTier?: QualityTier;
    /** 'on' | 'off' while the cinematic pass is being compared; restored onto <html> after page swaps. */
    __cityFx?: string;
  }
}

function currentRoute(): string {
  return routeOf(location.pathname) + location.hash;
}

/**
 * Persistent 3D island (transition:persist in Base.astro): mounted once and kept
 * alive across page navigations, so the camera can fly between routes instead of
 * reloading the city.
 */
export default function CityStage({ layout, japanese, mushrooms }: { layout: CityLayout; japanese: JapaneseBuildingData; mushrooms: MushroomData }) {
  const [tier, setTier] = useState<QualityTier | null>(null);
  const [fx, setFx] = useState(false);
  const [route, setRoute] = useState<string>('');

  useEffect(() => {
    const t = detectQuality();
    window.__cityTier = t;
    document.documentElement.dataset.quality = t;
    setTier(t);
    const f = detectFx();
    if (f.comparing) {
      window.__cityFx = f.on ? 'on' : 'off';
      document.documentElement.dataset.fx = window.__cityFx;
    }
    setFx(f.on);
    setRoute(currentRoute());

    const onLoad = () => setRoute(currentRoute());
    document.addEventListener('astro:page-load', onLoad);
    window.addEventListener('hashchange', onLoad);
    return () => {
      document.removeEventListener('astro:page-load', onLoad);
      window.removeEventListener('hashchange', onLoad);
    };
  }, []);

  if (!tier || tier === 'low') return null;
  return (
    <Suspense fallback={null}>
      <CityScene layout={layout} japanese={japanese} mushrooms={mushrooms} route={route} tier={tier} fx={fx} />
    </Suspense>
  );
}
