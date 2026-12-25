import React, { useEffect, useRef, useState } from 'react';

function normalizeMs(seconds) {
  const numeric = Number(seconds);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 0;
  }
  return Math.round(numeric * 1000);
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CountdownTimer({ seconds, onDone }) {
  const initialMs = normalizeMs(seconds);

  const [remainingMs, setRemainingMs] = useState(initialMs);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef(null);
  const onDoneRef = useRef(onDone);
  const hasFinishedRef = useRef(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    endTimeRef.current = null;
    hasFinishedRef.current = false;
    setIsRunning(false);
    setRemainingMs(initialMs);
  }, [initialMs]);

  const finishTimer = () => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(0);

    if (!hasFinishedRef.current) {
      hasFinishedRef.current = true;
      if (typeof onDoneRef.current === 'function') {
        onDoneRef.current();
      }
    }
  };

  useEffect(() => {
    if (!isRunning) return undefined;

    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + remainingMs;
    }

    const tick = () => {
      const nextRemaining = Math.max(0, endTimeRef.current - Date.now());

      if (nextRemaining === 0) {
        finishTimer();
        return;
      }

      setRemainingMs((prev) =>
        Math.ceil(prev / 1000) !== Math.ceil(nextRemaining / 1000)
          ? nextRemaining
          : prev
      );
    };

    tick();
    const intervalId = setInterval(tick, 100);

    return () => clearInterval(intervalId);
  }, [isRunning]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    endTimeRef.current = Date.now() + remainingMs;
    hasFinishedRef.current = false;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) return;
    const nextRemaining =
      endTimeRef.current !== null
        ? Math.max(0, endTimeRef.current - Date.now())
        : remainingMs;

    if (nextRemaining === 0) {
      finishTimer();
      return;
    }

    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingMs(nextRemaining);
  };

  const handleReset = () => {
    endTimeRef.current = null;
    hasFinishedRef.current = false;
    setIsRunning(false);
    setRemainingMs(initialMs);
  };

  const isAtInitialState = !isRunning && remainingMs === initialMs;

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
          disabled={isAtInitialState}
        >
          Reset
        </button>
      </div>
    </div>
  );
}