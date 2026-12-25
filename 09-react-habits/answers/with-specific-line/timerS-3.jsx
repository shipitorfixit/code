import React, { useState, useEffect, useRef, useCallback } from 'react';

function formatTime(ms) {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds, onDone }) {
  const initialMs = Math.max(0, (Number(seconds) || 0) * 1000);

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const remainingMsRef = useRef(initialMs);
  const onDoneRef = useRef(onDone);
  const hasCompletedRef = useRef(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Sync if the `seconds` prop changes
  useEffect(() => {
    const nextMs = Math.max(0, (Number(seconds) || 0) * 1000);
    setIsRunning(false);
    endTimeRef.current = null;
    remainingMsRef.current = nextMs;
    hasCompletedRef.current = false;
    setRemainingMs(nextMs);
  }, [seconds]);

  const tick = useCallback(() => {
    if (endTimeRef.current === null) return;

    const left = Math.max(0, endTimeRef.current - Date.now());
    remainingMsRef.current = left;
    setRemainingMs(left);

    if (left === 0) {
      endTimeRef.current = null;
      setIsRunning(false);
      if (!hasCompletedRef.current) {
        hasCompletedRef.current = true;
        onDoneRef.current?.();
      }
    }
  }, []);

  useEffect(() => {
    if (!isRunning) return;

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
  }, [isRunning, tick]);

  const handleStart = () => {
    if (isRunning || remainingMsRef.current <= 0) return;
    hasCompletedRef.current = false;
    endTimeRef.current = Date.now() + remainingMsRef.current;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) return;
    if (endTimeRef.current !== null) {
      const left = Math.max(0, endTimeRef.current - Date.now());
      remainingMsRef.current = left;
      setRemainingMs(left);
    }
    endTimeRef.current = null;
    setIsRunning(false);
  };

  const handleReset = () => {
    endTimeRef.current = null;
    remainingMsRef.current = initialMs;
    hasCompletedRef.current = false;
    setIsRunning(false);
    setRemainingMs(initialMs);
  };

  return (
    <div>
      <div aria-live="polite">{formatTime(remainingMs)}</div>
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