import { useState, useEffect, useRef, useCallback } from 'react';

function formatTime(ms) {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds = 0, onDone }) {
  const initialMs = Math.max(0, Number(seconds) || 0) * 1000;

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const intervalRef = useRef(null);
  const onDoneRef = useRef(onDone);
  const doneCalledRef = useRef(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const clearTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    if (endTimeRef.current === null) return;

    const left = Math.max(0, endTimeRef.current - Date.now());
    setRemainingMs(left);

    if (left === 0) {
      endTimeRef.current = null;
      clearTimer();
      setIsRunning(false);
      if (!doneCalledRef.current) {
        doneCalledRef.current = true;
        onDoneRef.current?.();
      }
    }
  }, [clearTimer]);

  // Reset if the `seconds` prop changes
  useEffect(() => {
    clearTimer();
    endTimeRef.current = null;
    doneCalledRef.current = false;
    setIsRunning(false);
    setRemainingMs(Math.max(0, Number(seconds) || 0) * 1000);
  }, [seconds, clearTimer]);

  // Manage interval and immediate wake-up sync when tab becomes visible
  useEffect(() => {
    if (!isRunning) return;

    tick();
    intervalRef.current = setInterval(tick, 100);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRunning, tick, clearTimer]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    doneCalledRef.current = false;
    endTimeRef.current = Date.now() + remainingMs;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) return;
    const left =
      endTimeRef.current !== null
        ? Math.max(0, endTimeRef.current - Date.now())
        : remainingMs;

    clearTimer();
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(left);

    if (left === 0 && !doneCalledRef.current) {
      doneCalledRef.current = true;
      onDoneRef.current?.();
    }
  };

  const handleReset = () => {
    clearTimer();
    endTimeRef.current = null;
    doneCalledRef.current = false;
    setIsRunning(false);
    setRemainingMs(Math.max(0, Number(seconds) || 0) * 1000);
  };

  return (
    <div>
      <div role="timer" aria-live="polite">
        {formatTime(remainingMs)}
      </div>
      <div>
        <button type="button" onClick={handleStart} disabled={isRunning || remainingMs <= 0}>
          Start
        </button>
        <button type="button" onClick={handlePause} disabled={!isRunning}>
          Pause
        </button>
        <button type="button" onClick={handleReset}>
          Reset
        </button>
      </div>
    </div>
  );
}