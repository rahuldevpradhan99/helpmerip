import { useEffect, useRef, useState } from 'react';
import { Camera, Square, ShieldCheck, RotateCcw } from 'lucide-react';

type TrackedExercise = 'squat' | 'pushup' | 'curl' | 'ohp';

interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

function angleDeg(a: Landmark, b: Landmark, c: Landmark): number {
  const baX = a.x - b.x;
  const baY = a.y - b.y;
  const bcX = c.x - b.x;
  const bcY = c.y - b.y;
  const dot = baX * bcX + baY * bcY;
  const mag = Math.hypot(baX, baY) * Math.hypot(bcX, bcY) || 0.0001;
  return Math.round((Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI);
}

const EXERCISE_CONFIG: Record<
  TrackedExercise,
  {
    label: string;
    cue: string;
    pts: [number, number, number];
    downThresh: number;
    upThresh: number;
    goodMsg: string;
    warnMsg: string;
  }
> = {
  squat: {
    label: 'Squat',
    cue: 'Stand sideways to camera · knees & hips visible',
    pts: [24, 26, 28], // right hip-knee-ankle
    downThresh: 100,
    upThresh: 162,
    goodMsg: 'Great depth reached! Drive up smoothly.',
    warnMsg: 'Sit deeper — aim for knee angle ≤ 100°.',
  },
  pushup: {
    label: 'Push-Up',
    cue: 'Place phone low & sideways · shoulder-elbow-wrist visible',
    pts: [12, 14, 16],
    downThresh: 95,
    upThresh: 158,
    goodMsg: 'Clean bottom depth! Lock out steadily.',
    warnMsg: 'Lower chest closer to floor (elbow ≤ 95°).',
  },
  curl: {
    label: 'Bicep Curl',
    cue: 'Side view · keep elbow pinned near ribs',
    pts: [12, 14, 16],
    downThresh: 55,
    upThresh: 155,
    goodMsg: 'Full peak curl! Control the eccentric down.',
    warnMsg: 'Extend elbow all the way down between reps.',
  },
  ohp: {
    label: 'Overhead Press',
    cue: 'Front/angled view · press wrists cleanly overhead',
    pts: [12, 14, 16],
    downThresh: 90,
    upThresh: 162,
    goodMsg: 'Strong overhead lockout!',
    warnMsg: 'Finish pressing straight to full elbow lockout.',
  },
};

export function FormCheckerPanel() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const stageRef = useRef<'up' | 'down'>('up');

  const [exercise, setExercise] = useState<TrackedExercise>('squat');
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reps, setReps] = useState(0);
  const [liveAngle, setLiveAngle] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('Click Start Camera to run local AI pose tracking.');

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
    setLoading(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setError('');
    setLoading(true);
    setReps(0);
    stageRef.current = 'up';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Lazy-load MediaPipe Tasks Vision directly from jsDelivr CDN (keeps main bundle tiny)
      const visionUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
      const vision = await import(/* @vite-ignore */ visionUrl);
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
      );
      const landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
      });

      setActive(true);
      setLoading(false);
      setFeedback(EXERCISE_CONFIG[exercise].cue);

      let lastTime = -1;
      const detect = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (video.currentTime !== lastTime && video.readyState >= 2) {
          lastTime = video.currentTime;
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const result = landmarker.detectForVideo(video, performance.now());
            const lm = result?.landmarks?.[0] as Landmark[] | undefined;
            if (lm) {
              const cfg = EXERCISE_CONFIG[exercise];
              const a = lm[cfg.pts[0]];
              const b = lm[cfg.pts[1]];
              const c = lm[cfg.pts[2]];
              if (a && b && c) {
                const ang = angleDeg(a, b, c);
                setLiveAngle(ang);

                // Draw clean tracking lines
                ctx.strokeStyle = '#C83223';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
                ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
                ctx.lineTo(c.x * canvas.width, c.y * canvas.height);
                ctx.stroke();

                [a, b, c].forEach((pt) => {
                  ctx.fillStyle = '#FFFFFF';
                  ctx.strokeStyle = '#141413';
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 6, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                });

                // State machine for rep counting
                if (exercise === 'curl') {
                  if (ang > cfg.upThresh && stageRef.current === 'down') {
                    stageRef.current = 'up';
                  } else if (ang < cfg.downThresh && stageRef.current === 'up') {
                    stageRef.current = 'down';
                    setReps((r) => r + 1);
                    setFeedback(cfg.goodMsg);
                  }
                } else {
                  if (ang < cfg.downThresh && stageRef.current === 'up') {
                    stageRef.current = 'down';
                    setFeedback(cfg.goodMsg);
                  } else if (ang > cfg.upThresh && stageRef.current === 'down') {
                    stageRef.current = 'up';
                    setReps((r) => r + 1);
                  } else if (stageRef.current === 'up' && ang < cfg.upThresh - 18 && ang > cfg.downThresh) {
                    setFeedback(cfg.warnMsg);
                  }
                }
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(detect);
      };
      detect();
    } catch (err) {
      stopCamera();
      setError(
        err instanceof Error
          ? `Could not start camera/pose model: ${err.message}`
          : 'Camera permission denied or MediaPipe model blocked.',
      );
    }
  };

  const cfg = EXERCISE_CONFIG[exercise];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E1DA] bg-white p-4">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#206A4B]">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% On-Device · Zero Video Uploaded · $0 Forever
          </div>
          <h3 className="mt-1 font-display text-lg font-bold text-[#141413]">
            Live AI Form & Rep Checker (MediaPipe Pose)
          </h3>
          <p className="text-xs text-[#5B5852]">
            Runs entirely in your browser via WebAssembly — tracks real joint angles and counts clean reps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={exercise}
            disabled={active}
            onChange={(e) => {
              setExercise(e.target.value as TrackedExercise);
              setReps(0);
              stageRef.current = 'up';
            }}
            className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#141413]"
          >
            {(Object.keys(EXERCISE_CONFIG) as TrackedExercise[]).map((k) => (
              <option key={k} value={k}>
                {EXERCISE_CONFIG[k].label}
              </option>
            ))}
          </select>

          {!active ? (
            <button
              type="button"
              disabled={loading}
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C83223] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9E2216] disabled:opacity-60"
            >
              <Camera className="h-3.5 w-3.5" />
              {loading ? 'Loading Pose Model…' : 'Start Camera'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-4 py-2 text-xs font-semibold text-white"
            >
              <Square className="h-3 w-3" />
              Stop
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F0C8C3] bg-[#FCECE9] p-3 text-xs text-[#9E2216]">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E4E1DA] bg-[#141413] lg:col-span-8">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
          {!active && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-[#CFCBC1]">
              <Camera className="h-10 w-10 opacity-50" />
              <div className="mt-2 font-display text-sm font-semibold text-white">
                {cfg.label} Angle Tracker Ready
              </div>
              <div className="mt-1 max-w-xs text-xs">{cfg.cue}</div>
            </div>
          )}
        </div>

        <div className="space-y-3 lg:col-span-4">
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Clean Reps Counted
              </span>
              <button
                type="button"
                onClick={() => setReps(0)}
                className="text-[#8C887F] hover:text-[#141413]"
                aria-label="Reset reps"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-1 font-display text-5xl font-bold tabular-nums text-[#C83223]">
              {reps}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
              Live Joint Angle
            </div>
            <div className="mt-1 font-mono-num text-3xl font-bold text-[#141413]">
              {liveAngle !== null ? `${liveAngle}°` : '—'}
            </div>
            <div className="mt-1 text-[11px] text-[#6B6760]">
              Target bottom ≤ {cfg.downThresh}° · Top ≥ {cfg.upThresh}°
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1DA] bg-[#FAF9F6] p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
              Live Coaching Cue
            </div>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#141413]">{feedback}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
