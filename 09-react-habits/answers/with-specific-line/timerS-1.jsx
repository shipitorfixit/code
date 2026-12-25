import React, { useState, useEffect, useRef, useCallback } from 'react';

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds = 0, onDone }) {
  const initialMs = Math.max(0, seconds * 1000);

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const onDoneRef = useRef(onDone);
  const hasCalledDoneRef = useRef(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const nextMs = Math.max(0, seconds * 1000);
    setIsRunning(false);
    endTimeRef.current = null;
    hasCalledDoneRef.current = false;
    setRemainingMs(nextMs);
  }, [seconds]);

  const syncRemaining = useCallback(() => {
    if (endTimeRef.current === null) return;

    const left = Math.max(0, endTimeRef.current - Date.now());
    setRemainingMs(left);

    if (left === 0) {
      endTimeRef.current = null;
      setIsRunning(false);
      if (!hasCalledDoneRef.current) {
        hasCalledDoneRef.current = true;
        onDoneRef.current?.();
      }
    }
  }, []);

  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(syncRemaining, 200);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncRemaining();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', syncRemaining);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', syncRemaining);
    };
  }, [isRunning, syncRemaining]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    hasCalledDoneRef.current = false;
    endTimeRef.current = Date.now() + remainingMs;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) return;
    syncRemaining();
    endTimeRef.current = null;
    setIsRunning(false);
  };

  const handleReset = () => {
    endTimeRef.current = null;
    hasCalledDoneRef.current = false;
    setIsRunning(false);
    setRemainingMs(Math.max(0, seconds * 1000));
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