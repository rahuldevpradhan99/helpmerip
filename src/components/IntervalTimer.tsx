import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Timer } from 'lucide-react';

interface IntervalTimerProps {
  defaultWork?: number;
  defaultRest?: number;
  defaultRounds?: number;
}

function playBeep(freq = 660, durationMs = 120) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, durationMs);
  } catch {
    // Ignore blocked audio contexts
  }
}

export function IntervalTimer({
  defaultWork = 40,
  defaultRest = 20,
  defaultRounds = 4,
}: IntervalTimerProps) {
  const [workSec, setWorkSec] = useState(defaultWork);
  const [restSec, setRestSec] = useState(defaultRest);
  const [rounds, setRounds] = useState(defaultRounds);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [round, setRound] = useState(1);
  const [timeLeft, setTimeLeft] = useState(defaultWork);
  const [sound, setSound] = useState(true);
  const timerRef = useRef<number | null>(null);

  const reset = (w = workSec, r = restSec, rds = rounds) => {
    setRunning(false);
    setWorkSec(w);
    setRestSec(r);
    setRounds(rds);
    setPhase('work');
    setRound(1);
    setTimeLeft(w);
  };

  useEffect(() => {
    if (!running || phase === 'done') return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (phase === 'work') {
          if (restSec <= 0) {
            if (round >= rounds) {
              setRunning(false);
              setPhase('done');
              if (sound) playBeep(880, 260);
              return 0;
            }
            setRound((rd) => rd + 1);
            if (sound) playBeep(720, 140);
            return workSec;
          }
          setPhase('rest');
          if (sound) playBeep(440, 160);
          return restSec;
        }
        // Finished rest
        if (round >= rounds) {
          setRunning(false);
          setPhase('done');
          if (sound) playBeep(880, 260);
          return 0;
        }
        setRound((rd) => rd + 1);
        setPhase('work');
        if (sound) playBeep(760, 160);
        return workSec;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running, phase, restSec, round, rounds, workSec, sound]);

  const phaseTotal = phase === 'work' ? Math.max(1, workSec) : Math.max(1, restSec);
  const pct = phase === 'done' ? 100 : ((phaseTotal - timeLeft) / phaseTotal) * 100;

  return (
    <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4 no-print">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
          <Timer className="h-3.5 w-3.5 text-[#C83223]" />
          HIIT & Rest Timer
        </div>
        <button
          type="button"
          onClick={() => setSound((s) => !s)}
          className="text-[#8C887F] hover:text-[#141413]"
          title={sound ? 'Mute beep' : 'Enable beep'}
          aria-label="Toggle timer sound"
        >
          {sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Presets */}
      <div className="mt-2.5 flex flex-wrap gap-1">
        {[
          { label: 'Tabata 20/10', w: 20, r: 10, rds: 8 },
          { label: '30/30', w: 30, r: 30, rds: 6 },
          { label: '40/20', w: 40, r: 20, rds: 4 },
          { label: '60s Rest', w: 60, r: 0, rds: 1 },
          { label: '90s Rest', w: 90, r: 0, rds: 1 },
          { label: '3m Rest', w: 180, r: 0, rds: 1 },
        ].map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => reset(p.w, p.r, p.rds)}
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
              workSec === p.w && restSec === p.r && rounds === p.rds
                ? 'bg-[#141413] text-white'
                : 'bg-[#F6F5F1] text-[#5B5852] hover:text-[#141413]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Live readout */}
      <div className="mt-3 rounded-xl bg-[#FAF9F6] p-3">
        <div className="flex items-baseline justify-between">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              phase === 'work'
                ? 'text-[#C83223]'
                : phase === 'rest'
                  ? 'text-[#2C5F8A]'
                  : 'text-[#206A4B]'
            }`}
          >
            {phase === 'done' ? 'Complete' : phase === 'work' ? 'Work / Timer' : 'Rest'}
          </span>
          <span className="font-mono-num text-[10px] text-[#8C887F]">
            Round {Math.min(round, rounds)}/{rounds}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <div className="font-display text-3xl font-bold tabular-nums text-[#141413]">
            {String(Math.floor(timeLeft / 60)).padStart(1, '0')}:
            {String(timeLeft % 60).padStart(2, '0')}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (phase === 'done') reset();
                else setRunning((v) => !v);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C83223] text-white transition hover:bg-[#9E2216]"
              aria-label={running ? 'Pause timer' : 'Start timer'}
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1DA] bg-white text-[#5B5852] hover:text-[#141413]"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E1DA]">
          <div
            className={`h-full transition-all duration-300 ${
              phase === 'work'
                ? 'bg-[#C83223]'
                : phase === 'rest'
                  ? 'bg-[#2C5F8A]'
                  : 'bg-[#206A4B]'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>
      </div>

      {/* Custom Work/Rest/Rounds inputs */}
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-[10px]">
        <label className="block">
          <span className="font-semibold uppercase text-[#8C887F]">Work (s)</span>
          <input
            type="number"
            min={5}
            max={600}
            value={workSec}
            onChange={(e) => reset(Math.max(5, Number(e.target.value) || 20), restSec, rounds)}
            className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] px-2 py-1 font-mono-num text-xs font-semibold text-[#141413]"
          />
        </label>
        <label className="block">
          <span className="font-semibold uppercase text-[#8C887F]">Rest (s)</span>
          <input
            type="number"
            min={0}
            max={600}
            value={restSec}
            onChange={(e) => reset(workSec, Math.max(0, Number(e.target.value) || 0), rounds)}
            className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] px-2 py-1 font-mono-num text-xs font-semibold text-[#141413]"
          />
        </label>
        <label className="block">
          <span className="font-semibold uppercase text-[#8C887F]">Rounds</span>
          <input
            type="number"
            min={1}
            max={30}
            value={rounds}
            onChange={(e) => reset(workSec, restSec, Math.max(1, Number(e.target.value) || 1))}
            className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] px-2 py-1 font-mono-num text-xs font-semibold text-[#141413]"
          />
        </label>
      </div>
    </div>
  );
}
