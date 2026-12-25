import { useState, useEffect, useRef, useCallback } from 'react';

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
  const completedRef = useRef(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const nextMs = Math.max(0, seconds * 1000);
    endTimeRef.current = null;
    completedRef.current = false;
    setIsRunning(false);
    setRemainingMs(nextMs);
  }, [seconds]);

  const syncRemaining = useCallback(() => {
    if (endTimeRef.current === null) return;

    const nextRemaining = Math.max(0, endTimeRef.current - Date.now());
    setRemainingMs(nextRemaining);

    if (nextRemaining === 0) {
      endTimeRef.current = null;
      setIsRunning(false);
      if (!completedRef.current) {
        completedRef.current = true;
        onDoneRef.current?.();
      }
    }
  }, []);

  useEffect(() => {
    if (!isRunning) return;

    syncRemaining();
    const intervalId = setInterval(syncRemaining, 100);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncRemaining();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRunning, syncRemaining]);

  const handleStart = () => {
    if (isRunning || remainingMs <= 0) return;
    completedRef.current = false;
    endTimeRef.current = Date.now() + remainingMs;
    setIsRunning(true);
  };

  const handlePause = () => {
    if (!isRunning) return;
    const nextRemaining =
      endTimeRef.current !== null
        ? Math.max(0, endTimeRef.current - Date.now())
        : remainingMs;
    endTimeRef.current = null;
    setRemainingMs(nextRemaining);
    setIsRunning(false);
  };

  const handleReset = () => {
    endTimeRef.current = null;
    completedRef.current = false;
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