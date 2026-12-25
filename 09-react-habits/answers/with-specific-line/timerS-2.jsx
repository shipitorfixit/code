import React, { useEffect, useRef, useState } from 'react';

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds = 0, onDone }) {
  const initialMs = Math.max(0, Number(seconds) || 0) * 1000;

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(initialMs);
  }, [initialMs]);

  useEffect(() => {
    if (!isRunning) return;

    const tick = () => {
      if (endTimeRef.current === null) return;
      const left = Math.max(0, endTimeRef.current - Date.now());
      setRemainingMs(left);

      if (left === 0) {
        endTimeRef.current = null;
        setIsRunning(false);
        onDoneRef.current?.();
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
    window.addEventListener('focus', tick);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', tick);
    };
  }, [isRunning]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    endTimeRef.current = Date.now() + remainingMs;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning || endTimeRef.current === null) return;
    const left = Math.max(0, endTimeRef.current - Date.now());
    endTimeRef.current = null;
    setRemainingMs(left);
    setIsRunning(false);

    if (left === 0) {
      onDoneRef.current?.();
    }
  };

  const handleReset = () => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(initialMs);
  };

  return (
    <div>
      <div role="timer" aria-label="Countdown timer">
        {formatTime(remainingMs)}
      </div>
      <div>
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning || remainingMs === 0}
        >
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