import { useEffect, useRef, useState } from 'react';

function sanitizeMs(seconds) {
  const numeric = Number(seconds);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.round(numeric * 1000);
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds, onDone }) {
  const initialMs = sanitizeMs(seconds);

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [status, setStatus] = useState('idle'); // 'idle' | 'running' | 'paused' | 'done'

  const endTimeRef = useRef(null);
  const onDoneRef = useRef(onDone);
  const hasCalledDoneRef = useRef(false);
  const prevInitialMsRef = useRef(initialMs);

  // Always keep the latest onDone without restarting the timer
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Reset if the parent updates the `seconds` prop
  useEffect(() => {
    if (prevInitialMsRef.current !== initialMs) {
      prevInitialMsRef.current = initialMs;
      endTimeRef.current = null;
      hasCalledDoneRef.current = false;
      setRemainingMs(initialMs);
      setStatus('idle');
    }
  }, [initialMs]);

  useEffect(() => {
    if (status !== 'running') return;

    const tick = () => {
      if (endTimeRef.current === null) return;
      const left = Math.max(0, endTimeRef.current - Date.now());
      setRemainingMs(left);

      if (left === 0) {
        endTimeRef.current = null;
        setStatus('done');
        if (!hasCalledDoneRef.current) {
          hasCalledDoneRef.current = true;
          onDoneRef.current?.();
        }
      }
    };

    tick();
    const intervalId = setInterval(tick, 100);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [status]);

  const handleStart = () => {
    if (status === 'running' || remainingMs <= 0) return;
    endTimeRef.current = Date.now() + remainingMs;
    hasCalledDoneRef.current = false;
    setStatus('running');
  };

  const handlePause = () => {
    if (status !== 'running') return;
    const left =
      endTimeRef.current !== null
        ? Math.max(0, endTimeRef.current - Date.now())
        : remainingMs;

    endTimeRef.current = null;
    setRemainingMs(left);

    if (left === 0) {
      setStatus('done');
      if (!hasCalledDoneRef.current) {
        hasCalledDoneRef.current = true;
        onDoneRef.current?.();
      }
    } else {
      setStatus('paused');
    }
  };

  const handleReset = () => {
    endTimeRef.current = null;
    hasCalledDoneRef.current = false;
    setRemainingMs(initialMs);
    setStatus('idle');
  };

  const isRunning = status === 'running';
  const isAtInitial = status === 'idle' && remainingMs === initialMs;

  return (
    <div>
      <div
        role="timer"
        aria-live="off"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatTime(remainingMs)}
      </div>

      <div>
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning || remainingMs <= 0}
        >
          Start
        </button>
        <button
          type="button"
          onClick={handlePause}
          disabled={!isRunning}
        >
          Pause
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={isAtInitial}
        >
          Reset
        </button>
      </div>
    </div>
  );
}