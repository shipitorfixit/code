import React, { useEffect, useRef, useState } from 'react';

function toSafeMs(seconds) {
  const numeric = Number(seconds);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 0;
  }
  return numeric * 1000;
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds, onDone }) {
  const initialMs = toSafeMs(seconds);

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const onDoneRef = useRef(onDone);
  const prevInitialMsRef = useRef(initialMs);

  // Keep latest onDone without restarting the active interval
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Reset if the seconds prop changes
  useEffect(() => {
    if (prevInitialMsRef.current !== initialMs) {
      prevInitialMsRef.current = initialMs;
      endTimeRef.current = null;
      setIsRunning(false);
      setRemainingMs(initialMs);
    }
  }, [initialMs]);

  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(() => {
      if (endTimeRef.current === null) return;

      const nextRemaining = Math.max(0, endTimeRef.current - Date.now());
      setRemainingMs(nextRemaining);

      if (nextRemaining <= 0) {
        clearInterval(intervalId);
        endTimeRef.current = null;
        setIsRunning(false);
        onDoneRef.current?.();
      }
    }, 100);

    return () => clearInterval(intervalId);
  }, [isRunning]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    endTimeRef.current = Date.now() + remainingMs;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) return;
    const left =
      endTimeRef.current !== null
        ? Math.max(0, endTimeRef.current - Date.now())
        : remainingMs;
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(left);
  };

  const handleReset = () => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(initialMs);
  };

  const isAtInitial = !isRunning && remainingMs === initialMs;

  return (
    <div role="timer" aria-label="Countdown timer">
      <div
        style={{
          fontVariantNumeric: 'tabular-nums',
          fontSize: '2rem',
          fontWeight: 600,
          marginBottom: '0.75rem',
        }}
      >
        {formatTime(remainingMs)}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning || remainingMs <= 0}
        >
          Start
        </button>
        <button type="button" onClick={handlePause} disabled={!isRunning}>
          Pause
        </button>
        <button type="button" onClick={handleReset} disabled={isAtInitial}>
          Reset
        </button>
      </div>
    </div>
  );
}