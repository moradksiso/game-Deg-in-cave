/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CaveHUD } from './components/CaveHUD';
import { CavePauseModal, CaveVictoryModal } from './components/CavePauseAndVictory';
import { CaveTitleScreen } from './components/CaveTitleScreen';
import { CaveUpgradesModal } from './components/CaveUpgradesModal';
import { CaveEngine } from './game/CaveEngine';
import { CaveHudSnapshot, CaveToast } from './types/cave';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CaveEngine | null>(null);

  const [hud, setHud] = useState<CaveHudSnapshot | null>(null);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [toasts, setToasts] = useState<CaveToast[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback((toast: Omit<CaveToast, 'id'>) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, ...toast }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new CaveEngine(mountEl, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onToast: pushToast,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || !hud) return;

      if (hud.screen === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          engine.setScreen('playing');
          engine.requestPointerLock();
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (upgradesOpen) {
          setUpgradesOpen(false);
        } else if (hud.screen === 'playing') {
          engine.setScreen('paused');
        } else if (hud.screen === 'paused') {
          engine.setScreen('playing');
        }
        return;
      }

      if (hud.screen !== 'playing') return;

      if (e.code === 'KeyU') {
        setUpgradesOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock();
          }
          return next;
        });
      } else if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'KeyM') {
        engine.toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud, upgradesOpen]);

  const handleStart = () => {
    engineRef.current?.setScreen('playing');
    engineRef.current?.requestPointerLock();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07090e]">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud && hud.screen === 'title' && (
        <CaveTitleScreen
          muted={hud.muted}
          onStart={handleStart}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud && hud.screen === 'playing' && (
        <CaveHUD
          hud={hud}
          toasts={toasts}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onOpenUpgrades={() => {
            if (document.pointerLockElement) document.exitPointerLock();
            setUpgradesOpen(true);
          }}
          onRecallCamp={() => engineRef.current?.recallToCamp()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => {
            setUpgradesOpen(false);
            engineRef.current?.setScreen('paused');
          }}
          onLockPointer={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {hud && hud.screen === 'playing' && upgradesOpen && (
        <CaveUpgradesModal
          hud={hud}
          onClose={() => setUpgradesOpen(false)}
          onSellAll={() => engineRef.current?.sellAllInventory()}
          onBuyUpgrade={(cat) => engineRef.current?.buyUpgrade(cat)}
        />
      )}

      {hud && hud.screen === 'paused' && (
        <CavePauseModal
          hud={hud}
          onResume={() => {
            engineRef.current?.setScreen('playing');
            engineRef.current?.requestPointerLock();
          }}
          onNewCave={() => {
            engineRef.current?.generateNewCave(true);
            engineRef.current?.setScreen('playing');
            engineRef.current?.requestPointerLock();
          }}
          onBackToTitle={() => engineRef.current?.setScreen('title')}
        />
      )}

      {hud && hud.screen === 'victory' && (
        <CaveVictoryModal
          hud={hud}
          onContinueExploring={() => {
            engineRef.current?.setScreen('playing');
            engineRef.current?.requestPointerLock();
          }}
          onPlayNewCave={() => {
            engineRef.current?.generateNewCave(true);
            engineRef.current?.setScreen('playing');
            engineRef.current?.requestPointerLock();
          }}
        />
      )}
    </div>
  );
}
