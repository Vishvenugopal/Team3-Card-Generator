import React, { useState, useRef, useCallback, useEffect } from 'react';
import { generatePuzzle } from './engine/generator.js';
import BlueprintCard from './components/BlueprintCard.jsx';
import Team3Logo from './components/Team3Logo.jsx';
import Team3Stars from './components/Team3Stars.jsx';

const STAR_OPTIONS = [
  { value: 1, aria: '1 star difficulty' },
  { value: 2, aria: '2 star difficulty' },
  { value: 3, aria: '3 star difficulty' },
];

const ALL_DIFFS = [1, 2, 3];
const EXIT_DURATION_MS = 140;
const ENTER_DURATION_MS = 270;

function EyeIcon({ hidden }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {hidden ? (
        <>
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      ) : (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

export default function App() {
  const [selectedDiffs, setSelectedDiffs] = useState(ALL_DIFFS);
  const [theme, setTheme] = useState('pink');
  const [hideByDefault, setHideByDefault] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [animClass, setAnimClass] = useState('');
  const [dealId, setDealId] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [keyPulse, setKeyPulse] = useState(null);
  const recentSignaturesRef = useRef(new Set());
  const isAnimatingRef = useRef(false);
  const timersRef = useRef([]);
  const pulseTimerRef = useRef(null);
  const infoBtnRef = useRef(null);
  const closeModalBtnRef = useRef(null);
  const modalRef = useRef(null);

  const triggerKeyPulse = useCallback((btnName) => {
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    setKeyPulse(null);
    requestAnimationFrame(() => {
      setKeyPulse(btnName);
      pulseTimerRef.current = setTimeout(() => setKeyPulse(null), 260);
    });
  }, []);

  const createNext = useCallback((diffs) => {
    const pool = diffs && diffs.length > 0 ? diffs : ALL_DIFFS;
    const targetDiff = pool[Math.floor(Math.random() * pool.length)];

    const puzzle = generatePuzzle(targetDiff, recentSignaturesRef.current);
    if (puzzle) {
      recentSignaturesRef.current.add(puzzle.signature);
      if (recentSignaturesRef.current.size > 40) {
        const first = recentSignaturesRef.current.values().next().value;
        recentSignaturesRef.current.delete(first);
      }
    }
    return puzzle;
  }, []);

  const [deck, setDeck] = useState(() => ({
    history: [{ puzzle: createNext(ALL_DIFFS), revealed: false }],
    index: 0,
  }));
  // Cards start hidden by default
  const [flipped, setFlipped] = useState(true);
  const [lastAction, setLastAction] = useState('deal');

  const currentEntry = deck.history[deck.index];
  const currentPuzzle = currentEntry?.puzzle;
  const isMixActive = selectedDiffs.length === ALL_DIFFS.length;
  const shouldHideOnBack =
    !flipped && (lastAction === 'reveal' || (hideByDefault && lastAction !== 'back'));
  const canGoBack = deck.index > 0 || shouldHideOnBack;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'pink' ? '#d44ca9' : '#2ba626');
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!infoOpen) return;
    closeModalBtnRef.current?.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setInfoOpen(false);
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      infoBtnRef.current?.focus();
    };
  }, [infoOpen]);

  const runTransition = (direction, swapFn) => {
    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;
    const exitCls = direction === 'next' ? 'card-exit-next' : 'card-exit-prev';
    const enterCls = direction === 'next' ? 'card-enter-next' : 'card-enter-prev';

    setAnimClass(exitCls);
    const t1 = setTimeout(() => {
      swapFn();
      setDealId((id) => id + 1);
      setAnimClass(enterCls);
      // Safety fallback only; primary clear happens cleanly in onAnimationEnd
      const t2 = setTimeout(() => {
        setAnimClass((cur) => (cur === enterCls ? '' : cur));
        isAnimatingRef.current = false;
      }, ENTER_DURATION_MS + 140);
      timersRef.current.push(t2);
    }, EXIT_DURATION_MS);
    timersRef.current.push(t1);
  };

  const handleCardAnimEnd = () => {
    if (animClass === 'card-enter-next' || animClass === 'card-enter-prev') {
      setAnimClass('');
      isAnimatingRef.current = false;
    }
  };

  const markCurrentRevealed = useCallback(() => {
    setDeck((prev) => {
      const entry = prev.history[prev.index];
      if (!entry || entry.revealed) return prev;
      const updated = [...prev.history];
      updated[prev.index] = { ...entry, revealed: true };
      return { ...prev, history: updated };
    });
  }, []);

  const handleToggleFlip = useCallback(() => {
    const next = !flipped;
    triggerKeyPulse('toggle');
    setFlipped(next);
    setLastAction(next ? 'hide' : 'reveal');
    if (!next) {
      markCurrentRevealed();
    }
    if (currentPuzzle) {
      setStatusMessage(
        next
          ? `${currentPuzzle.difficulty}-star blueprint hidden.`
          : `Revealed ${currentPuzzle.difficulty}-star ${currentPuzzle.orientation === 'diag' ? 'diagonal' : 'standard'} blueprint with ${currentPuzzle.pieces.length} blocks.`
      );
    }
  }, [flipped, currentPuzzle, markCurrentRevealed, triggerKeyPulse]);

  const handleNewCard = useCallback(() => {
    if (isAnimatingRef.current) return;
    const next = createNext(selectedDiffs);
    if (!next) return;
    triggerKeyPulse('new');
    runTransition('next', () => {
      setDeck((prev) => {
        const updated = [
          ...prev.history.slice(0, prev.index + 1).slice(-29),
          { puzzle: next, revealed: !hideByDefault },
        ];
        return {
          history: updated,
          index: updated.length - 1,
        };
      });
      // Remounted via dealId key so it enters already hidden/revealed with no mid-air flip
      setFlipped(hideByDefault);
      setLastAction('deal');
      setStatusMessage(
        hideByDefault
          ? `New ${next.difficulty}-star blueprint ready, hidden.`
          : `New ${next.difficulty}-star ${next.orientation === 'diag' ? 'diagonal' : 'standard'} blueprint revealed.`
      );
    });
  }, [createNext, selectedDiffs, hideByDefault, triggerKeyPulse]);

  const handlePrevCard = useCallback(() => {
    if (isAnimatingRef.current) return;
    if (shouldHideOnBack) {
      triggerKeyPulse('back');
      setFlipped(true);
      setLastAction('hide');
      if (currentPuzzle) {
        setStatusMessage(`${currentPuzzle.difficulty}-star blueprint hidden.`);
      }
      return;
    }
    if (deck.index === 0) return;
    triggerKeyPulse('back');
    const prevEntry = deck.history[deck.index - 1];
    runTransition('prev', () => {
      setDeck((prev) =>
        prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
      );
      // Restore the card's actual revealed state so unrevealed skipped cards stay hidden
      setFlipped(!prevEntry?.revealed);
      setLastAction('back');
      if (prevEntry?.puzzle) {
        setStatusMessage(
          prevEntry.revealed
            ? `Returned to previous ${prevEntry.puzzle.difficulty}-star blueprint.`
            : `Returned to previous ${prevEntry.puzzle.difficulty}-star blueprint, hidden.`
        );
      }
    });
  }, [deck.index, deck.history, shouldHideOnBack, currentPuzzle, triggerKeyPulse]);

  // Keyboard shortcuts:
  // - Space / ArrowRight: reveal card if hidden, otherwise generate a new blueprint
  // - ArrowLeft: hide card first if just revealed / hidden-by-default, otherwise previous card
  useEffect(() => {
    const onKeyDown = (e) => {
      if (infoOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target && target.closest && target.closest('input, textarea, select')) return;

      if (e.code === 'Space' || e.key === 'ArrowRight') {
        // Let focused header/footer buttons handle Space normally
        if (
          e.code === 'Space' &&
          target &&
          target.closest &&
          target.closest('button')
        ) {
          return;
        }
        e.preventDefault();
        if (flipped) {
          handleToggleFlip();
        } else {
          handleNewCard();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [infoOpen, flipped, handleToggleFlip, handleNewCard, handlePrevCard]);

  const handleSelectMix = () => {
    setSelectedDiffs(ALL_DIFFS);
  };

  const handleToggleDifficulty = (val) => {
    setSelectedDiffs((prev) => {
      if (prev.includes(val)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== val);
      }
      return [...prev, val].sort((a, b) => a - b);
    });
  };

  return (
    <div className="box-shell">
      <header className="cover-header">
        <div className="brand-lockup">
          <Team3Logo className="header-logo-svg" ariaHidden />
          <h1 className="site-title">
            <span className="sr-only">TEAM3 </span>Blueprint Generator
          </h1>
        </div>

        <div className="utility-controls">
          <div className="theme-toggle" role="group" aria-label="Box color theme">
            <button
              type="button"
              className={`swatch-btn swatch-pink ${theme === 'pink' ? 'active' : ''}`}
              aria-pressed={theme === 'pink'}
              aria-label="Pink theme"
              title="Pink edition"
              onClick={() => setTheme('pink')}
            />
            <button
              type="button"
              className={`swatch-btn swatch-green ${theme === 'green' ? 'active' : ''}`}
              aria-pressed={theme === 'green'}
              aria-label="Green theme"
              title="Green edition"
              onClick={() => setTheme('green')}
            />
          </div>

          <button
            type="button"
            className={`util-pill-btn ${hideByDefault ? 'is-on' : ''}`}
            aria-pressed={hideByDefault}
            aria-label={hideByDefault ? 'Hide new cards by default (on)' : 'Hide new cards by default (off)'}
            title="Toggle whether newly generated cards start hidden"
            onClick={() => setHideByDefault((h) => !h)}
          >
            <EyeIcon hidden={hideByDefault} />
            <span>Hide new</span>
          </button>

          <button
            ref={infoBtnRef}
            type="button"
            className="info-btn"
            aria-label="Info about TEAM3 Blueprint Generator"
            aria-expanded={infoOpen}
            aria-controls={infoOpen ? 'info-dialog' : undefined}
            onClick={() => setInfoOpen(true)}
          >
            <span className="info-badge" aria-hidden="true">i</span>
            <span>Info</span>
          </button>
        </div>
      </header>

      <nav className="diff-bar" aria-label="Select difficulty levels">
        <button
          type="button"
          className={`diff-pill diff-mix ${isMixActive ? 'active' : ''}`}
          aria-pressed={isMixActive}
          onClick={handleSelectMix}
        >
          Mix <span className="mix-note">(recommended)</span>
        </button>
        <span className="diff-divider" aria-hidden="true" />
        <div className="diff-stars-group" role="group" aria-label="Star difficulties">
          {STAR_OPTIONS.map((opt) => {
            const isActive = selectedDiffs.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                className={`diff-pill diff-star ${isActive ? 'active' : ''}`}
                aria-pressed={isActive}
                aria-label={opt.aria}
                onClick={() => handleToggleDifficulty(opt.value)}
              >
                <Team3Stars count={opt.value} size={16} className="pill-stars" ariaHidden />
              </button>
            );
          })}
        </div>
      </nav>

      <main className="stage">
        <BlueprintCard
          key={dealId}
          puzzle={currentPuzzle}
          flipped={flipped}
          animClass={animClass}
          justFlipped={lastAction === 'reveal' || lastAction === 'hide'}
          onToggleFlip={handleToggleFlip}
          onAnimEnd={handleCardAnimEnd}
        />
      </main>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </div>

      <section className="action-bar" aria-label="Blueprint controls">
        <button
          type="button"
          className={`btn-card btn-secondary btn-back ${keyPulse === 'back' ? 'is-key-pulse' : ''}`}
          onClick={handlePrevCard}
          disabled={!canGoBack}
          aria-label={shouldHideOnBack ? 'Hide card' : 'Previous card'}
        >
          ←
        </button>

        <button
          type="button"
          className={`btn-card btn-primary ${keyPulse === 'new' ? 'is-key-pulse' : ''}`}
          onClick={handleNewCard}
        >
          New Blueprint
        </button>

        <button
          type="button"
          className={`btn-card btn-secondary btn-toggle ${keyPulse === 'toggle' ? 'is-key-pulse' : ''}`}
          onClick={handleToggleFlip}
        >
          {flipped ? 'Reveal' : 'Hide'}
        </button>
      </section>

      <footer className="site-meta">
        <p className="disclaimer">
          Fan-made tool. Not affiliated with TEAM3 or Brain Games.
        </p>
        <p className="creator-credit">
          Tool created by Vish Venugopal
        </p>
      </footer>

      {infoOpen && (
        <div
          id="info-dialog"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="info-modal-title"
          onClick={() => setInfoOpen(false)}
        >
          <div className="info-modal" ref={modalRef} onClick={(e) => e.stopPropagation()}>
            <div className="info-modal-header">
              <h2 id="info-modal-title">About This Tool</h2>
              <button
                ref={closeModalBtnRef}
                type="button"
                className="modal-close"
                aria-label="Close info window"
                onClick={() => setInfoOpen(false)}
              >
                ×
              </button>
            </div>

            <section aria-labelledby="info-modal-title">
              <p>
                This free <strong>TEAM3 3v3 puzzle generator</strong> creates unlimited, physically balanced custom blueprint cards using the five blocks, so you can play forever without running out of cards!
              </p>
              <p>
                The stars indicate difficulty:{' '}
                <Team3Stars count={1} size={14} className="inline-stars" ariaHidden /> is easy,{' '}
                <Team3Stars count={2} size={14} className="inline-stars" ariaHidden /> is medium, and{' '}
                <Team3Stars count={3} size={14} className="inline-stars" ariaHidden /> is hard.
                You can select any combination or use <strong>Mix</strong> for all three.
              </p>
            </section>

            <section className="info-section" aria-labelledby="info-game-title">
              <h2 id="info-game-title">About The Original Board Game</h2>
              <p>
                <strong>TEAM3</strong> is a fast-paced party board game, published by Brain Games (designed by Alex Cutler and Matt Fantastic), where teams of three race to build a structure from colorful blocks.
              </p>
              <p>
                The <em>Architect</em> views the blueprint card and gestures silently, the <em>Supervisor</em> relays instructions aloud, and the blindfolded <em>Builder</em> assembles the pieces by touch.
              </p>
            </section>

            <p className="info-modal-note">
              This is an unofficial fan-made companion tool, not affiliated with TEAM3 or Brain Games!
            </p>
            <p className="info-modal-credit">
              Tool created by Vish Venugopal
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
