/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CaveHUD } from './components/CaveHUD';
import { CaveMachineModal } from './components/CaveMachineModal';
import { CavePauseModal, CaveVictoryModal } from './components/CavePauseAndVictory';
import { CaveJournalModal, CaveStoryModal } from './components/CaveStory';
import { CaveTitleScreen } from './components/CaveTitleScreen';
import { CaveEngine } from './game/CaveEngine';
import { CaveHudSnapshot, CaveToast, MachineKind } from './types/cave';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CaveEngine | null>(null);

  const [hud, setHud] = useState<CaveHudSnapshot | null>(null);
  const [machine, setMachine] = useState<MachineKind | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [toasts, setToasts] = useState<CaveToast[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback((toast: Omit<CaveToast, 'id'>) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, ...toast }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;
    const engine = new CaveEngine(mountEl, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onToast: pushToast,
      onOpenMachine: (kind) => {
        engine.setUiBlocked(true);
        setMachine(kind);
      },
    });
    engineRef.current = engine;
    if (import.meta.env.DEV) (window as unknown as { __cave?: CaveEngine }).__cave = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  const play = useCallback(() => {
    engineRef.current?.setScreen('playing');
    engineRef.current?.requestPointerLock();
  }, []);

  const closeMachine = useCallback(() => {
    const engine = engineRef.current;
    setMachine(null);
    engine?.closeMachine();
    engine?.setUiBlocked(false);
    engine?.requestPointerLock();
  }, []);

  const closeStory = useCallback(() => {
    engineRef.current?.closeStory();
    play();
  }, [play]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || !hud) return;

      if (hud.screen === 'title') {
        if (e.code === 'Enter') {
          e.preventDefault();
          play();
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (journalOpen) setJournalOpen(false);
        else if (machine) closeMachine();
        else if (hud.screen === 'story') closeStory();
        else if (hud.screen === 'playing') engine.setScreen('paused');
        else if (hud.screen === 'paused') play();
        return;
      }

      if (hud.screen !== 'playing' || machine) return;
      if (e.code === 'KeyH') setDockCollapsed((p) => !p);
      else if (e.code === 'KeyM') engine.toggleMute();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud, machine, journalOpen, play, closeMachine, closeStory]);

  const engine = () => engineRef.current;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07090e]">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud && hud.screen === 'title' && (
        <CaveTitleScreen
          muted={hud.muted}
          hasSave={hud.hasSave}
          level={hud.level}
          storyFound={hud.storyFound.length}
          onStart={play}
          onNewGame={() => {
            engine()?.newGame();
            play();
          }}
          onToggleMute={() => engine()?.toggleMute()}
        />
      )}

      {hud && hud.screen === 'playing' && (
        <CaveHUD
          hud={hud}
          toasts={toasts}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onToggleMute={() => engine()?.toggleMute()}
          onPause={() => {
            if (machine) closeMachine();
            engine()?.setScreen('paused');
          }}
          onLockPointer={() => engine()?.requestPointerLock()}
        />
      )}

      {hud && hud.screen === 'playing' && machine && (
        <CaveMachineModal
          kind={machine}
          hud={hud}
          onClose={closeMachine}
          onSellAll={() => engine()?.sellAllInventory()}
          onSellOne={(bt) => engine()?.sellOne(bt)}
          onBuyUpgrade={(cat) => engine()?.buyUpgrade(cat)}
          onBuyTool={(k) => engine()?.buyTool(k)}
        />
      )}

      {hud && hud.screen === 'story' && hud.activeStoryChapter !== null && (
        <CaveStoryModal chapter={hud.activeStoryChapter} foundCount={hud.storyFound.length} onContinue={closeStory} />
      )}

      {hud && hud.screen === 'paused' && (
        <CavePauseModal
          hud={hud}
          onResume={play}
          onOpenJournal={() => setJournalOpen(true)}
          onRescue={() => {
            engine()?.emergencyRescue();
            play();
          }}
          onRegenerate={() => {
            engine()?.regenerateLevel();
            play();
          }}
          onBackToTitle={() => engine()?.setScreen('title')}
        />
      )}

      {hud && journalOpen && <CaveJournalModal found={hud.storyFound} onClose={() => setJournalOpen(false)} />}

      {hud && hud.screen === 'victory' && (
        <CaveVictoryModal
          hud={hud}
          onNextLevel={() => {
            engine()?.nextLevel();
            play();
          }}
          onContinueExploring={play}
          onNewGame={() => {
            engine()?.newGame();
            play();
          }}
        />
      )}
    </div>
  );
}
