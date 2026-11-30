import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Home,
  BarChart2,
  Play,
  BookOpen,
  User,
  LogOut,
  Wifi,
  WifiOff,
  CheckCircle2,
  Scale,
  Clock,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Sparkles,
  X,
  Plus,
  RefreshCw,
  Volume2,
  VolumeX,
  Timer,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useKinestepPad, ESP_PRESETS } from './hooks/useKinestepPad';
import { useAuth } from './context/useAuth';
import { KinoMascot } from './components/KinoMascot';
import LoginScreen from './components/LoginScreen';

const DIRECTIONS = ['KIRI', 'ATAS', 'BAWAH', 'KANAN'];
const CHALLENGE_TIME_LIMIT = 3.0; // Batas waktu 3.0 detik per langkah untuk Tantangan Terukur

export default function App() {
  const { user, userChildren, activeChild, setActiveChild, logout, loading, addChild } = useAuth();

  // State Gameplay: IDLE | COUNTDOWN | PLAYING | FEEDBACK | SUMMARY
  const [gameState, setGameState] = useState('IDLE');
  const gameStateRef = useRef(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const handlePanelStepRef = useRef(null);

  // Callback instan dari sensor MQTT / WebSocket (tanpa delay render frame)
  const handleInstantStep = useCallback((panel) => {
    if (handlePanelStepRef.current && gameStateRef.current === 'PLAYING') {
      handlePanelStepRef.current(panel);
    }
  }, []);

  // Koneksi ESP32 via EMQX Cloud (menggunakan DEFAULT_MQTT_URL dari useKinestepPad.js)
  const {
    wsUrl: espUrl,
    setWsUrl: setEspUrl,
    isConnected,
    sensorData,
    sendTare,
    sendTargetPanel,
    sendDeviceBuzzer,
    sendSensitivity,
  } = useKinestepPad(undefined, handleInstantStep);

  // Mode Layar Penuh (Fullscreen untuk iPad / Tablet / TV Terapi)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => { });
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => { });
    }
  };

  // Sensitivitas Beban Pijakan (kg)
  const [padSensitivity, setPadSensitivity] = useState(8); // 4kg | 8kg | 15kg

  // Navigasi & State Halaman
  const [activeTab, setActiveTab] = useState('beranda');
  const isDemoUser = user?.email === 'rani.kusuma@email.com';

  useEffect(() => {
    if (isDemoUser && activeTab !== 'activity') {
      setActiveTab('activity');
    }
  }, [isDemoUser, activeTab]);

  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newChildAge, setNewChildAge] = useState('6 tahun');
  const [newChildWeight, setNewChildWeight] = useState(20);

  const [selectedChildOverride, setSelectedChildOverride] = useState(null);
  const selectedChild = selectedChildOverride || activeChild?.name || 'Hanafi';
  const setSelectedChild = setSelectedChildOverride;
  const [gameMode, setGameMode] = useState('visual'); // 'visual' | 'challenge'
  const [selectedDirection, setSelectedDirection] = useState('ACAK'); // 'KIRI' | 'ATAS' | 'BAWAH' | 'KANAN' | 'ACAK'
  const [challengeTargetCount, setChallengeTargetCount] = useState(6);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [countdown, setCountdown] = useState(3);
  const [stepIndex, setStepIndex] = useState(0);
  const [sequence, setSequence] = useState([]);
  const [targetPanel, setTargetPanel] = useState('KIRI');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [sessionResults, setSessionResults] = useState([]);
  const [lastFeedback, setLastFeedback] = useState({
    status: 'CORRECT', // 'CORRECT' | 'WRONG' | 'TIMEOUT'
    score: 100,
    time: 0.42,
  });

  const [historyList, setHistoryList] = useState([
    { id: 1, date: 'Sen, 20 Mei', mode: 'Latihan visual & suara', avgMs: 420, accuracy: '2/3 tepat' },
    { id: 2, date: 'Sab, 18 Mei', mode: 'Latihan visual & suara', avgMs: 480, accuracy: '3/3 tepat' },
    { id: 3, date: 'Kam, 15 Mei', mode: 'Latihan visual & suara', avgMs: 510, accuracy: '3/3 tepat' },
  ]);

  const stepStartTimeRef = useRef(0);
  const stepHandledRef = useRef(false);

  // ==========================================
  // AUDIO ENGINE (SUARA PERINTAH & EFEK BEEP)
  // ==========================================
  const playTone = useCallback(
    (freq = 520, duration = 0.12, type = 'sine') => {
      if (!soundEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // Abaikan jika browser memblokir autoplay
      }
    },
    [soundEnabled]
  );

  const speakCommand = useCallback(
    (text, rate = 1.0) => {
      if (!soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'id-ID';
        utterance.rate = rate;
        utterance.pitch = 1.15;
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.error('Speech synthesis error:', e);
      }
    },
    [soundEnabled]
  );

  // 1. Mulai Permainan Baru
  const startNewGame = () => {
    const totalSteps = gameMode === 'challenge' ? challengeTargetCount : 4;
    const newSeq =
      selectedDirection === 'ACAK'
        ? Array.from({ length: totalSteps }, () => DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)])
        : Array(totalSteps).fill(selectedDirection);

    setSequence(newSeq);
    setStepIndex(0);
    setTargetPanel(newSeq[0]);
    sendTargetPanel(newSeq[0]);
    setSessionResults([]);
    setShowSetupModal(false);
    setCountdown(3);
    setGameState('COUNTDOWN');
    speakCommand(`Bersiap, panel ${newSeq[0].toLowerCase()}`, 1.05);
  };

  // 2. Efek Hitung Mundur 3 Detik + Bunyi Beep -> Otomatis Pindah ke PLAYING
  useEffect(() => {
    if (gameState !== 'COUNTDOWN') return;

    playTone(countdown === 1 ? 660 : 480, 0.12, 'sine');

    if (countdown > 1) {
      const timer = setTimeout(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => {
        setElapsedSec(0);
        stepStartTimeRef.current = Date.now();
        stepHandledRef.current = false;
        setGameState('PLAYING');

        playTone(880, 0.18, 'triangle');
        speakCommand(
          gameMode === 'challenge' ? `Cepat injak ${targetPanel.toLowerCase()}!` : `Injak ${targetPanel.toLowerCase()}!`,
          gameMode === 'challenge' ? 1.2 : 1.05
        );
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [gameState, countdown, targetPanel, gameMode, playTone, speakCommand]);

  // 3. Evaluasi Pijakan Multi-Pad (KIRI / ATAS / BAWAH / KANAN) atau Timeout
  const handlePanelStep = useCallback(
    (steppedPanel, isTimeout = false) => {
      if (gameState !== 'PLAYING' || stepHandledRef.current) return;
      if (!isTimeout && (!steppedPanel || steppedPanel === 'NONE')) return;
      stepHandledRef.current = true;

      const reactionTimeSec = isTimeout
        ? CHALLENGE_TIME_LIMIT
        : Number(((Date.now() - stepStartTimeRef.current) / 1000).toFixed(2));

      const isCorrect = !isTimeout && steppedPanel === targetPanel;
      let stepScore = 40;
      let status = 'WRONG';

      if (isTimeout) {
        stepScore = 0;
        status = 'TIMEOUT';
        playTone(220, 0.35, 'sawtooth');
        speakCommand('Waktu habis! Ayo lebih cepat lagi!', 1.1);
      } else if (isCorrect) {
        status = 'CORRECT';
        const penaltyMultiplier = gameMode === 'challenge' ? 22 : 15;
        stepScore = Math.max(60, Math.round(100 - reactionTimeSec * penaltyMultiplier));
        playTone(784, 0.12, 'sine');
        setTimeout(() => playTone(1046, 0.2, 'sine'), 120);
        speakCommand(reactionTimeSec < 1.0 ? 'Luar biasa cepat!' : 'Hebat sekali!', 1.1);
      } else {
        status = 'WRONG';
        stepScore = 40;
        playTone(260, 0.25, 'sawtooth');
        speakCommand(`Itu panel ${steppedPanel.toLowerCase()}, targetnya ${targetPanel.toLowerCase()}!`, 1.05);
      }

      const record = {
        step: stepIndex + 1,
        target: targetPanel,
        actual: isTimeout ? 'TIMEOUT' : steppedPanel,
        isCorrect,
        reactionTimeSec,
        score: stepScore,
        pressureKg: sensorData.pressure_kg || 18.5,
      };

      // Kirim sinyal feedback audio buzzer ke karpet fisik ESP32
      sendDeviceBuzzer(isCorrect ? 'SUCCESS' : 'WRONG');

      // Efek getar haptic pada perangkat mobile/tablet
      try {
        if ('vibrate' in navigator) {
          navigator.vibrate(isCorrect ? 40 : [60, 40, 60]);
        }
      } catch {
        // no-op
      }

      setSessionResults((prev) => [...prev, record]);
      setLastFeedback({ status, score: stepScore, time: reactionTimeSec });
      setGameState('FEEDBACK');
    },
    [gameState, targetPanel, gameMode, stepIndex, sensorData.pressure_kg, playTone, speakCommand, sendDeviceBuzzer]
  );

  useEffect(() => {
    handlePanelStepRef.current = handlePanelStep;
  }, [handlePanelStep]);

  // 4. Timer Waktu Respons saat PLAYING aktif (+ Auto-Timeout jika mode Tantangan Terukur > 3.0 detik)
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const interval = setInterval(() => {
      const currentElapsed = (Date.now() - stepStartTimeRef.current) / 1000;
      setElapsedSec(currentElapsed.toFixed(1));

      if (gameMode === 'challenge' && currentElapsed >= CHALLENGE_TIME_LIMIT) {
        clearInterval(interval);
        handlePanelStep('TIMEOUT', true);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [gameState, stepIndex, gameMode, handlePanelStep]);

  // 5. Dengarkan sensor fisik ESP32 Multi-Pad hanya saat status PLAYING
  useEffect(() => {
    if (gameState === 'PLAYING' && sensorData.active_panel && sensorData.active_panel !== 'NONE') {
      handlePanelStep(sensorData.active_panel);
    }
  }, [sensorData.active_panel, gameState, handlePanelStep]);

  // Dengarkan keyboard panah sebagai simulasi cepat
  useEffect(() => {
    const onKeyDown = (e) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowUp') handlePanelStep('ATAS');
      if (e.key === 'ArrowDown') handlePanelStep('BAWAH');
      if (e.key === 'ArrowLeft') handlePanelStep('KIRI');
      if (e.key === 'ArrowRight') handlePanelStep('KANAN');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handlePanelStep]);

  // 6. Lanjut ke Instruksi Berikutnya atau SUMMARY
  const nextStep = useCallback(() => {
    if (stepIndex + 1 < sequence.length) {
      const nextIdx = stepIndex + 1;
      const nextTarget = sequence[nextIdx];
      setStepIndex(nextIdx);
      setTargetPanel(nextTarget);
      sendTargetPanel(nextTarget);
      setCountdown(3);
      setGameState('COUNTDOWN');
      speakCommand(`Bersiap, panel ${nextTarget.toLowerCase()}`, 1.05);
    } else {
      sendTargetPanel('NONE');
      const avgMs = Math.round(
        (sessionResults.reduce((acc, r) => acc + r.reactionTimeSec, 0) / sessionResults.length) * 1000
      );
      const correctCount = sessionResults.filter((r) => r.isCorrect).length;
      const directionLabel = selectedDirection === 'ACAK' ? 'Acak 4 Arah' : `Panel ${selectedDirection}`;
      setHistoryList((prev) => [
        {
          id: Date.now(),
          date: 'Baru saja',
          mode:
            gameMode === 'visual'
              ? `Visual & suara (${directionLabel})`
              : `Tantangan terukur (${sequence.length}x • ${directionLabel})`,
          avgMs: avgMs || 420,
          accuracy: `${correctCount}/${sequence.length} tepat`,
        },
        ...prev,
      ]);
      setGameState('SUMMARY');
      speakCommand(`Latihan selesai! Kerja bagus, ${selectedChild}!`, 1.05);
    }
  }, [stepIndex, sequence, sessionResults, gameMode, selectedDirection, selectedChild, speakCommand, sendTargetPanel]);

  // 7. Otomatis lanjut dari layar FEEDBACK setelah 2.5 detik (hands-free)
  useEffect(() => {
    if (gameState !== 'FEEDBACK') return;
    const autoNextTimer = setTimeout(() => {
      nextStep();
    }, 2500);
    return () => clearTimeout(autoNextTimer);
  }, [gameState, nextStep]);

  // ==========================================
  // TAMPILAN LOADING SESI & OTENTIKASI
  // ==========================================
  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50">
        <KinoMascot mood="happy" className="w-20 h-20 animate-bounce" />
        <p className="text-xs font-bold text-slate-500 mt-4 tracking-wider uppercase">
          Memuat Ruang Terapi Kinestep...
        </p>
      </div>
    );
  }

  // JIKA PENGGUNA BELUM LOGIN -> TAMPILKAN LAYAR LOGIN & REGISTER
  if (!user) {
    return <LoginScreen />;
  }

  // ==========================================
  // TAMPILAN LAYAR GAMEPLAY (COUNTDOWN / PLAYING / FEEDBACK / SUMMARY)
  // ==========================================
  if (gameState !== 'IDLE') {
    const totalScore = Math.round(
      sessionResults.reduce((acc, r) => acc + r.score, 0) / Math.max(1, sessionResults.length)
    );
    const avgTimeSec = (
      sessionResults.reduce((acc, r) => acc + r.reactionTimeSec, 0) / Math.max(1, sessionResults.length)
    ).toFixed(1);
    const accuracyPct = Math.round(
      (sessionResults.filter((r) => r.isCorrect).length / Math.max(1, sessionResults.length)) * 100
    );

    const remainingChallengeTime = Math.max(0, CHALLENGE_TIME_LIMIT - Number(elapsedSec)).toFixed(1);
    const challengeTimePercent = Math.max(0, ((CHALLENGE_TIME_LIMIT - Number(elapsedSec)) / CHALLENGE_TIME_LIMIT) * 100);

    return (
      <div className="min-h-dvh bg-gradient-to-br from-blue-50 via-indigo-50/60 to-purple-50 flex flex-col justify-between p-4 sm:p-6">
        {/* Top Bar Gameplay Responsif */}
        <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 bg-white/85 backdrop-blur px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-sm">
            <img src="/favicon.svg" alt="KINESTEP" className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg shadow-sm" />
            <span className="font-extrabold tracking-tight text-xs sm:text-base bg-gradient-to-r from-sky-600 via-blue-600 to-orange-500 bg-clip-text text-transparent">
              KINESTEP
            </span>
            <span
              className={`hidden sm:inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full ${gameMode === 'challenge' ? 'bg-pink-100 text-pink-700' : 'bg-blue-100 text-blue-700'
                }`}
            >
              {gameMode === 'challenge' ? 'Tantangan Terukur' : 'Visual & Suara'} • {selectedDirection}
            </span>
          </div>

          {gameState !== 'SUMMARY' && (
            <div className="order-3 sm:order-2 w-full sm:w-auto text-center bg-white/90 px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold text-slate-600 shadow-sm">
              Instruksi {stepIndex + 1} dari {sequence.length} ({selectedDirection})
            </div>
          )}

          <div className="order-2 sm:order-3 flex items-center gap-2">
            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh (Fullscreen)'}
              className="p-2 rounded-full shadow-sm bg-white/90 hover:bg-white text-slate-700 transition cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                if (soundEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                setSoundEnabled(!soundEnabled);
              }}
              title={soundEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
              className={`p-2 rounded-full shadow-sm transition cursor-pointer ${soundEnabled ? 'bg-blue-100 text-blue-700' : 'bg-white/90 text-slate-400'
                }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                sendTargetPanel('NONE');
                setGameState('IDLE');
              }}
              className="bg-white/90 hover:bg-white px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs font-semibold text-slate-700 shadow-sm transition cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>

        {/* Konten Tengah Gameplay */}
        <div className="max-w-4xl w-full mx-auto my-auto py-4 flex flex-col items-center">
          {/* 0. LAYAR HITUNG MUNDUR 3 DETIK SEBELUM INJAK PAD */}
          {gameState === 'COUNTDOWN' && (
            <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl shadow-slate-200/70 w-full max-w-md flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-150">
              <span
                className={`text-[10px] sm:text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full ${gameMode === 'challenge' ? 'text-pink-600 bg-pink-50' : 'text-blue-600 bg-blue-50'
                  }`}
              >
                {gameMode === 'challenge' ? 'TANTANGAN CEPAT • BERSIAP' : 'BERSIAP-SIAP'}
              </span>

              <div className="my-4 sm:my-5 relative flex items-center justify-center">
                <KinoMascot mood="happy" className="w-28 h-28 sm:w-32 sm:h-32" />
                <div
                  className={`absolute -bottom-2 -right-2 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl text-white font-extrabold text-2xl sm:text-3xl flex items-center justify-center shadow-lg animate-bounce ${gameMode === 'challenge'
                      ? 'bg-gradient-to-tr from-pink-500 to-rose-500'
                      : 'bg-gradient-to-tr from-blue-500 to-purple-500'
                    }`}
                >
                  {countdown}
                </div>
              </div>

              <h2 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-2">
                Bersiap injak pad <span className="text-blue-600 underline">{targetPanel}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 px-2">
                {gameMode === 'challenge'
                  ? `Kamu punya waktu ${CHALLENGE_TIME_LIMIT.toFixed(1)} detik untuk menginjak pad ${targetPanel} setelah hitungan selesai!`
                  : `Pad akan menyala otomatis dalam ${countdown} detik...`}
              </p>

              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-5 sm:mt-6">
                <div
                  className={`h-full transition-all duration-1000 ease-linear ${gameMode === 'challenge'
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500'
                      : 'bg-gradient-to-r from-blue-500 to-purple-500'
                    }`}
                  style={{ width: `${((4 - countdown) / 3) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* 1. LAYAR GAMEPLAY DANCE PAD 2x2 */}
          {gameState === 'PLAYING' && (
            <div className="flex flex-col items-center w-full animate-in fade-in duration-150">
              {/* Bar Indikator Waktu */}
              <div className="flex flex-col items-center gap-2 mb-4 sm:mb-6 w-full">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                  {gameMode === 'visual' ? (
                    <div className="bg-white px-4 sm:px-5 py-2 rounded-full shadow-sm flex items-center gap-2 border border-slate-100">
                      <Clock className="w-4 h-4 text-blue-500" />
                      <span className="text-xs text-slate-500 font-medium">Waktu respons</span>
                      <span className="text-sm sm:text-base font-bold text-slate-800">{elapsedSec} dtk</span>
                    </div>
                  ) : (
                    <div className="bg-white px-4 sm:px-5 py-2 rounded-full shadow-sm flex items-center gap-2 border border-pink-200">
                      <Timer className="w-4 h-4 text-pink-600 animate-pulse" />
                      <span className="text-xs text-slate-500 font-medium">Sisa waktu</span>
                      <span
                        className={`text-sm sm:text-base font-extrabold ${Number(remainingChallengeTime) <= 1.0 ? 'text-rose-600' : 'text-pink-600'
                          }`}
                      >
                        {remainingChallengeTime} dtk
                      </span>
                    </div>
                  )}

                  <button
                    onClick={() => speakCommand(`Injak ${targetPanel.toLowerCase()}!`, 1.1)}
                    className="bg-white hover:bg-blue-50 text-blue-600 px-3.5 py-2 rounded-full shadow-sm border border-slate-100 text-xs font-bold flex items-center gap-1.5 transition"
                    title="Ulangi suara instruksi"
                  >
                    <Volume2 className="w-4 h-4" /> Ulangi Suara
                  </button>
                </div>

                {gameMode === 'challenge' && (
                  <div className="w-56 sm:w-64 h-2 bg-pink-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${challengeTimePercent < 35 ? 'bg-rose-500' : 'bg-pink-500'
                        }`}
                      style={{ width: `${challengeTimePercent}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Grid Dance Pad 2x2 Responsif */}
              <div className="relative bg-slate-800 p-3 sm:p-4 rounded-3xl shadow-2xl border-4 border-slate-700 w-full max-w-[320px] sm:max-w-md aspect-square grid grid-cols-2 gap-2.5 sm:gap-3.5">
                {[
                  { id: 'KIRI', label: 'KIRI', icon: ArrowLeft, activeBg: 'bg-blue-400 border-white shadow-[0_0_30px_rgba(96,165,250,0.9)]', idleBg: 'bg-indigo-950/80 text-indigo-300/60' },
                  { id: 'ATAS', label: 'ATAS', icon: ArrowUp, activeBg: 'bg-rose-400 border-white shadow-[0_0_30px_rgba(251,113,133,0.9)]', idleBg: 'bg-rose-950/70 text-rose-300/60' },
                  { id: 'BAWAH', label: 'BAWAH', icon: ArrowDown, activeBg: 'bg-emerald-400 border-white shadow-[0_0_30px_rgba(52,211,153,0.9)]', idleBg: 'bg-emerald-950/70 text-emerald-300/60' },
                  { id: 'KANAN', label: 'KANAN', icon: ArrowRight, activeBg: 'bg-amber-300 border-white shadow-[0_0_35px_rgba(252,211,77,0.95)]', idleBg: 'bg-amber-950/70 text-amber-300/60' },
                ].map((pad) => {
                  const Icon = pad.icon;
                  const isTarget = targetPanel === pad.id;
                  const isPhysicallyStepped = sensorData.active_panel === pad.id;
                  return (
                    <button
                      key={pad.id}
                      onClick={() => handlePanelStep(pad.id)}
                      className={`rounded-2xl flex flex-col items-center justify-center gap-1.5 sm:gap-2 transition-all duration-200 border-2 ${isPhysicallyStepped
                          ? 'bg-emerald-300 border-white text-slate-950 scale-95 shadow-[0_0_35px_rgba(16,185,129,0.95)]'
                          : isTarget
                            ? `${pad.activeBg} text-slate-900 scale-[1.02]`
                            : `${pad.idleBg} border-transparent hover:opacity-90`
                        }`}
                    >
                      <Icon className={`w-7 h-7 sm:w-8 sm:h-8 ${isTarget ? 'animate-bounce' : ''}`} />
                      <span className="text-[11px] sm:text-xs font-extrabold tracking-wider">{pad.label}</span>
                    </button>
                  );
                })}

                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white shadow-lg flex items-center justify-center border-4 border-slate-800">
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" />
                  </div>
                </div>
              </div>

              <p className="mt-4 sm:mt-6 text-xs sm:text-sm text-slate-600 font-medium text-center px-2">
                Injak pad fisik <span className="font-bold text-slate-900 underline">{targetPanel}</span>
              </p>

              {/* Indikator Live Status Sensor ESP32 & Simulasi */}
              <div className="mt-3 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 w-full px-2">
                <button
                  onClick={() => handlePanelStep(targetPanel)}
                  className="w-full sm:w-auto justify-center bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 sm:py-2 rounded-full shadow flex items-center gap-2 transition"
                >
                  <Play className="w-3.5 h-3.5" /> Simulasikan pijakan ({targetPanel})
                </button>
                <span className="text-[11px] sm:text-xs text-slate-600 bg-white/90 border border-slate-200 px-3.5 py-1.5 rounded-full shadow-2xs text-center">
                  Tekanan: <b>{sensorData.pressure_kg} kg</b> • Pad Terinjak:{' '}
                  <b className={sensorData.active_panel !== 'NONE' ? 'text-emerald-600' : 'text-slate-400'}>
                    {sensorData.active_panel}
                  </b>
                </span>
              </div>
            </div>
          )}

          {/* 2. LAYAR FEEDBACK MASKOT KINO (OTOMATIS LANJUT 2.5 DETIK) */}
          {gameState === 'FEEDBACK' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 w-full max-w-2xl animate-in fade-in zoom-in-95 duration-150">
              <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 flex flex-col items-center justify-center text-center">
                <KinoMascot
                  mood={lastFeedback.status === 'CORRECT' ? 'happy' : 'neutral'}
                  className="w-28 h-28 sm:w-36 sm:h-36 mb-2 sm:mb-3"
                />
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-800">Kino</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {lastFeedback.status === 'CORRECT'
                    ? 'Kamu luar biasa!'
                    : lastFeedback.status === 'TIMEOUT'
                      ? 'Waktunya habis, ayo lebih gesit!'
                      : 'Ayo coba lebih fokus lagi!'}
                </p>
              </div>

              <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase text-slate-400">
                  {lastFeedback.status === 'CORRECT'
                    ? 'PIJAKAN TEPAT'
                    : lastFeedback.status === 'TIMEOUT'
                      ? 'WAKTU HABIS (TIMEOUT)'
                      : 'PAD KURANG TEPAT'}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">
                  {lastFeedback.status === 'CORRECT'
                    ? 'Hebat sekali!'
                    : lastFeedback.status === 'TIMEOUT'
                      ? 'Terlewat!'
                      : 'Hampir tepat!'}
                </h2>
                <div className="flex gap-1.5 my-3 text-amber-400">
                  <Sparkles className="w-5 h-5 fill-amber-400" />
                  <Sparkles className="w-5 h-5 fill-amber-400" />
                  <Sparkles className="w-5 h-5 fill-amber-400" />
                </div>

                <div className="w-full bg-slate-50 rounded-2xl px-5 py-3 flex justify-between items-center mt-2 border border-slate-100">
                  <span className="text-xs font-semibold text-slate-500">
                    Skor ({lastFeedback.time} dtk)
                  </span>
                  <span className="text-xl font-extrabold text-slate-800">{lastFeedback.score}</span>
                </div>

                <button
                  onClick={nextStep}
                  className="w-full mt-4 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-xs sm:text-sm py-3 px-4 sm:px-5 rounded-2xl flex items-center justify-between gap-2 transition text-left"
                >
                  <span>
                    {stepIndex + 1 < sequence.length
                      ? 'Otomatis lanjut ke instruksi berikutnya...'
                      : 'Membuka ringkasan hasil...'}
                  </span>
                  <span className="w-6 h-6 shrink-0 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center animate-pulse">
                    {stepIndex + 1}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 3. LAYAR RINGKASAN PERMAINAN */}
          {gameState === 'SUMMARY' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl shadow-slate-200/70 w-full max-w-xl text-center">
              <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-emerald-600 uppercase">
                SESI SELESAI • {gameMode === 'challenge' ? 'TANTANGAN TERUKUR' : 'VISUAL & SUARA'} ({selectedDirection})
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-1">Ringkasan Permainan</h2>
              <p className="text-xs text-slate-500 mt-1">
                Kerja bagus, {selectedChild}! Berikut hasil latihanmu hari ini.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mt-5 sm:mt-6 items-center">
                <div className="bg-amber-50/80 rounded-2xl p-4 sm:p-5 flex flex-col items-center border border-amber-100">
                  <KinoMascot className="w-24 h-24 sm:w-28 sm:h-28" />
                  <div className="mt-3 bg-white px-4 py-1.5 rounded-full shadow-sm text-xs font-bold text-slate-700">
                    SKOR AKHIR <span className="text-lg font-extrabold text-slate-900 ml-1">{totalScore}</span>
                    <span className="text-slate-400">/100</span>
                  </div>
                </div>

                <div className="space-y-2.5 sm:space-y-3 text-left">
                  <div className="bg-slate-50 p-3 sm:p-3.5 rounded-2xl flex items-center justify-between border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                        <Clock className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-slate-600">Rata-rata Waktu</span>
                    </div>
                    <span className="text-sm font-extrabold text-slate-800">{avgTimeSec} dtk</span>
                  </div>

                  <div className="bg-slate-50 p-3 sm:p-3.5 rounded-2xl flex items-center justify-between border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-slate-600">Ketepatan Pad</span>
                    </div>
                    <span className="text-sm font-extrabold text-slate-800">{accuracyPct}%</span>
                  </div>

                  <div className="bg-slate-50 p-3 sm:p-3.5 rounded-2xl flex items-center justify-between border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                        <Scale className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-slate-600">Tekanan Kaki</span>
                    </div>
                    <span className="text-sm font-extrabold text-emerald-700">Baik</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-6 sm:mt-7">
                <button
                  onClick={() => setGameState('IDLE')}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs sm:text-sm py-3 rounded-xl transition"
                >
                  ✓ Selesai
                </button>
                <button
                  onClick={startNewGame}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm py-3 rounded-xl transition flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" /> Main Lagi
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="h-2 sm:h-4" />
      </div>
    );
  }

  // ==========================================
  // TAMPILAN UTAMA (DASHBOARD ORANG TUA RESPONSIF)
  // ==========================================
  return (
    <div className="min-h-dvh bg-gradient-to-b from-blue-50/70 via-white to-pink-50/40 pb-14 sm:pb-16">
      <header className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="KINESTEP" className="w-8 h-8 rounded-xl shadow-sm" />
          <span className="font-extrabold tracking-tight bg-gradient-to-r from-sky-600 via-blue-600 to-orange-500 bg-clip-text text-transparent">
            KINESTEP
          </span>
        </div>

        <button
          onClick={logout}
          className="text-xs font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1.5 transition cursor-pointer"
          title="Keluar dari akun Anda"
        >
          Keluar ({user?.name ? user.name.split(' ')[0] : 'User'}) <LogOut className="w-3.5 h-3.5" />
        </button>
      </header>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-5 sm:pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block bg-white border border-slate-200/80 text-slate-600 text-[10px] sm:text-[11px] font-bold px-3 py-1 rounded-full tracking-wider uppercase shadow-2xs">
            RUANG TERAPI & ORANG TUA
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            Halo, {user?.displayName || user?.name || 'Bunda'}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pantau perkembangan motorik, kecepatan reaksi, dan keseimbangan pijakan anak dari satu tempat.
          </p>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col gap-3 w-full md:w-auto">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${isConnected ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'
                  }`}
              >
                {isConnected ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-extrabold uppercase tracking-wider ${isConnected ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                  >
                    {isConnected ? 'PERANGKAT TERHUBUNG' : 'MENUNGGU KARPET ESP32'}
                  </span>
                  {isConnected && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full">
                      KS-PAD-01
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isConnected
                    ? `Pad Aktif: ${sensorData.active_panel || 'NONE'} (${sensorData.pressure_kg || 0} kg)`
                    : 'Menunggu stream EMQX Cloud dari ESP32 KS-PAD-01'}
                </p>
              </div>
            </div>

            <button
              onClick={sendTare}
              title="Tare / Nol-kan Load Cell"
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-2 rounded-xl border border-slate-200 transition shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Tare
            </button>
          </div>

          {/* Input Alamat Broker EMQX / WebSocket */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={espUrl}
                onChange={(e) => setEspUrl(e.target.value)}
                placeholder="wss://g1b2825b.ala.asia-southeast1.emqxsl.com:8084/mqtt"
                className="text-xs font-mono text-slate-800 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white w-full sm:w-64"
                title="Alamat Broker EMQX Cloud WSS atau WebSocket ESP32"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400">Pilihan cepat:</span>
                {ESP_PRESETS.map((p) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => setEspUrl(p.url)}
                    className={`text-[10px] px-2 py-1 rounded-lg font-bold transition cursor-pointer ${espUrl === p.url
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <nav className="max-w-5xl mx-auto px-4 sm:px-6 mb-6 sm:mb-8">
        <div
          className={`bg-white/90 backdrop-blur border border-slate-100 rounded-2xl p-2 shadow-sm grid gap-2 ${isDemoUser ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-5'
            }`}
        >
          {!isDemoUser && (
            <button
              onClick={() => setActiveTab('beranda')}
              className={`py-2.5 px-3 sm:px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${activeTab === 'beranda' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50'
                }`}
            >
              <Home className="w-4 h-4" /> Beranda
            </button>
          )}

          {!isDemoUser && (
            <button
              onClick={() => setActiveTab('insight')}
              className={`py-2.5 px-3 sm:px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${activeTab === 'insight' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50'
                }`}
            >
              <BarChart2 className="w-4 h-4" /> Insight
            </button>
          )}

          <button
            onClick={() => setShowSetupModal(true)}
            className="order-first sm:order-none py-3 sm:py-2.5 px-4 rounded-xl text-xs font-extrabold text-white bg-gradient-to-r from-sky-500 via-blue-600 to-orange-500 hover:opacity-95 shadow-md shadow-sky-200 flex items-center justify-center gap-2 transition col-span-2 sm:col-span-1"
          >
            <Play className="w-4 h-4 fill-white" /> Mulai Latihan
          </button>

          <button
            onClick={() => setActiveTab('activity')}
            className={`py-2.5 px-3 sm:px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${activeTab === 'activity' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50'
              }`}
          >
            <BookOpen className="w-4 h-4" /> Activity
          </button>

          {!isDemoUser && (
            <button
              onClick={() => setActiveTab('profil')}
              className={`py-2.5 px-3 sm:px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${activeTab === 'profil' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50'
                }`}
            >
              <User className="w-4 h-4" /> Profil
            </button>
          )}
        </div>
      </nav>

      {/* KONTEN TAB 1: BERANDA */}
      {activeTab === 'beranda' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                RINGKASAN HARI INI
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">Perkembangan {selectedChild}</h2>
            </div>
            <span
              className={`text-[10px] sm:text-[11px] font-bold px-3 py-1 rounded-full ${isConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                }`}
            >
              ● {isConnected ? 'PERANGKAT TERHUBUNG' : 'MODE OFFLINE'}
            </span>
          </div>

          <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">PROFIL MOTORIK</span>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-800">{selectedChild}</h3>
                <p className="text-xs text-slate-500">7 tahun 4 bulan • Laki-laki</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 font-extrabold flex items-center justify-center">
                H
              </div>
            </div>

            <div className="bg-slate-50/70 rounded-2xl p-3.5 sm:p-4 mb-4 sm:mb-5 border border-slate-100">
              <div className="flex justify-between text-[11px] text-slate-400 mb-2">
                <span>Reaction Time</span>
                <span>3 sesi terakhir</span>
              </div>
              <svg viewBox="0 0 600 90" className="w-full h-16 sm:h-20 overflow-visible">
                <defs>
                  <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M 10,45 Q 150,55 300,48 T 590,32 L 590,85 L 10,85 Z" fill="url(#lineGrad)" />
                <path d="M 10,45 Q 150,55 300,48 T 590,32" fill="none" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" />
                <circle cx="10" cy="45" r="4" fill="#3B82F6" />
                <circle cx="300" cy="48" r="4" fill="#3B82F6" />
                <circle cx="590" cy="32" r="4" fill="#3B82F6" />
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="bg-blue-50/90 border border-blue-100 rounded-2xl p-4 sm:p-5">
                <span className="text-[10px] sm:text-[11px] font-bold text-blue-700 uppercase">
                  RATA-RATA REACTION TIME
                </span>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5 sm:mt-2">
                  {historyList[0]?.avgMs || 420} ms
                </div>
                <p className="text-xs text-blue-600 font-semibold mt-1">12% lebih cepat</p>
              </div>

              <div className="bg-pink-50/90 border border-pink-100 rounded-2xl p-4 sm:p-5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] sm:text-[11px] font-bold text-pink-700 uppercase">
                    TEKANAN PIJAKAN (LIVE)
                  </span>
                  <button
                    onClick={sendTare}
                    title="Tare / Nol-kan Load Cell"
                    className="text-[10px] bg-white px-2.5 py-0.5 rounded-full text-pink-700 font-bold border border-pink-200 hover:bg-pink-100"
                  >
                    Tare
                  </button>
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5 sm:mt-2">
                  {isConnected ? `${sensorData.pressure_kg || 0} kg` : '0 kg'}
                </div>
                <p className="text-xs text-pink-700 font-bold mt-1">
                  Pad Tertekan:{' '}
                  <span
                    className={`font-black uppercase px-2 py-0.5 rounded-md ${sensorData.active_panel && sensorData.active_panel !== 'NONE'
                        ? 'bg-pink-600 text-white animate-pulse'
                        : 'bg-slate-100 text-slate-600'
                      }`}
                  >
                    {sensorData.active_panel || 'NONE'}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Kiri: {sensorData.left_kg || 0}kg • Kanan: {sensorData.right_kg || 0}kg
                </p>
              </div>

              <div className="bg-amber-50/90 border border-amber-100 rounded-2xl p-4 sm:p-5">
                <span className="text-[10px] sm:text-[11px] font-bold text-amber-700 uppercase">
                  KATEGORI TERAKHIR
                </span>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5 sm:mt-2">Ringan</div>
                <p className="text-xs text-amber-700 font-semibold mt-1">Terus pertahankan!</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">SESI TERAKHIR</span>
                  <h3 className="text-base font-extrabold text-slate-800">Hasil Terbaru</h3>
                </div>
                <span className="text-[11px] bg-slate-100 px-2.5 py-1 rounded-full font-bold text-slate-600">
                  HASIL ORI-02
                </span>
              </div>

              <div className="flex items-center gap-4 sm:gap-6 py-2">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-8 border-blue-500 flex flex-col items-center justify-center shrink-0">
                  <span className="text-base sm:text-lg font-extrabold text-slate-800">2/3</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Instruksi</span>
                </div>
                <div className="space-y-3 flex-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Waktu rata-rata</span>
                    <span className="font-bold text-slate-800">0.42 detik</span>
                  </div>
                  <div className="flex justify-between text-xs items-center">
                    <span className="text-slate-500">Status motorik</span>
                    <span className="bg-emerald-100 text-emerald-700 font-extrabold px-2.5 py-0.5 rounded-full text-[10px]">
                      RINGAN
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">AKTIVITAS</span>
                  <h3 className="text-base font-extrabold text-slate-800">Riwayat Latihan</h3>
                </div>
                <button
                  onClick={() => setActiveTab('insight')}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Lihat semua
                </button>
              </div>

              <div className="space-y-2.5 sm:space-y-3">
                {historyList.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="w-8 h-8 shrink-0 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                        <Play className="w-3.5 h-3.5 fill-blue-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800">{item.date}</p>
                        <p className="text-[11px] text-slate-500 truncate">{item.mode}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-extrabold text-slate-800">{item.avgMs} ms</p>
                      <p className="text-[10px] text-slate-500">{item.accuracy}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* KONTEN TAB 2: INSIGHT */}
      {activeTab === 'insight' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6">
          <div>
            <span className="text-[11px] font-bold text-blue-600 uppercase">PERKEMBANGAN MOTORIK</span>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">Insight Latihan & Reaksi</h2>
            <p className="text-xs text-slate-500">
              Grafik membantu melihat pola kecepatan reaksi, tekanan pijakan kaki, dan ketepatan instruksi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div className="md:col-span-2 bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800">Tren Reaction Time</h3>
                  <p className="text-[11px] text-slate-400">Kecepatan respons per sesi (ms)</p>
                </div>
                <span className="bg-blue-50 text-blue-600 text-[10px] sm:text-[11px] font-bold px-3 py-1 rounded-full">
                  20 HARI
                </span>
              </div>
              <div className="h-36 flex items-end justify-between gap-1.5 sm:gap-2 pt-6 px-1 sm:px-2">
                {[520, 490, 510, 460, 475, 430, 440, 410].map((val, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                    <div
                      style={{ height: `${(val / 600) * 100}%` }}
                      className="w-full max-w-[28px] bg-blue-400 rounded-t-lg transition-all"
                    />
                    <span className="text-[10px] text-slate-400">S{idx + 1}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 bg-blue-50/80 text-blue-800 text-xs p-3 rounded-xl font-medium">
                📈 <b>Meningkat 18%</b> — Respons Hanafi semakin cepat dibanding awal bulan.
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100 flex flex-col items-center justify-between text-center">
              <div className="w-full text-left">
                <h3 className="text-sm font-extrabold text-slate-800">Akurasi Instruksi</h3>
                <p className="text-[11px] text-slate-400">Rata-rata 5 sesi terakhir</p>
              </div>
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-[12px] border-blue-500 flex flex-col items-center justify-center my-4">
                <span className="text-xl sm:text-2xl font-extrabold text-slate-800">76%</span>
                <span className="text-[10px] text-slate-400">Akurasi</span>
              </div>
              <p className="text-xs text-slate-500">● Berhasil 19 &nbsp;&nbsp; ○ Terlewat 4</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-800">Distribusi Tekanan Pijakan</h3>
                <p className="text-[11px] text-slate-400">Perbandingan beban kaki kiri & kanan (kg)</p>
              </div>
              <span className="bg-emerald-100 text-emerald-700 text-[10px] sm:text-[11px] font-extrabold px-3 py-1 rounded-full">
                SEIMBANG
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2 sm:gap-4 pt-4">
              {[
                { sesi: 'Sesi 1', l: 17, r: 18 },
                { sesi: 'Sesi 2', l: 18, r: 18.5 },
                { sesi: 'Sesi 3', l: 17.5, r: 19 },
                { sesi: 'Sesi 4', l: 19, r: 18.8 },
                { sesi: 'Sesi 5', l: 18.5, r: 18.5 },
              ].map((d) => (
                <div key={d.sesi} className="flex flex-col items-center">
                  <div className="h-24 flex items-end gap-1 sm:gap-1.5">
                    <div
                      style={{ height: `${d.l * 4}px` }}
                      className="w-3 sm:w-3.5 bg-blue-400 rounded-t-md"
                      title={`Kiri: ${d.l}kg`}
                    />
                    <div
                      style={{ height: `${d.r * 4}px` }}
                      className="w-3 sm:w-3.5 bg-pink-400 rounded-t-md"
                      title={`Kanan: ${d.r}kg`}
                    />
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-slate-500 mt-2 font-medium">{d.sesi}</span>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* KONTEN TAB 3: ACTIVITY */}
      {activeTab === 'activity' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6">
          <div>
            <span className="text-[11px] font-bold text-purple-600 uppercase">EDUKASI & TERAPI KELUARGA</span>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">Activity</h2>
            <p className="text-xs text-slate-500">
              Panduan latihan rehabilitasi motorik, stimulasi fokus visual-suara, dan keseimbangan pijakan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {[
              {
                num: '01',
                tag: 'REHABILITASI RINGAN',
                title: 'Latihan Koordinasi Visual-Motorik 10 Menit di Rumah',
                time: '10 menit membaca',
                bg: 'bg-blue-50 border-blue-100',
                tagColor: 'text-blue-700 bg-blue-100',
              },
              {
                num: '02',
                tag: 'REHABILITASI SEDANG',
                title: 'Panduan Bertahap Melatih Respons Kaki Tanpa Ketergantungan Musik',
                time: '12 menit membaca',
                bg: 'bg-pink-50 border-pink-100',
                tagColor: 'text-pink-700 bg-pink-100',
              },
              {
                num: '03',
                tag: 'KESEIMBANGAN KAKI',
                title: 'Membaca Pola Tekanan Pijakan untuk Melatih Stabilitas Berdiri Anak',
                time: '8 menit membaca',
                bg: 'bg-amber-50 border-amber-100',
                tagColor: 'text-amber-700 bg-amber-100',
              },
              {
                num: '04',
                tag: 'STIMULASI FOKUS',
                title: 'Cara Memberikan Instruksi Suara yang Efektif Saat Sesi Terapi',
                time: '6 menit membaca',
                bg: 'bg-emerald-50 border-emerald-100',
                tagColor: 'text-emerald-700 bg-emerald-100',
              },
            ].map((card) => (
              <div key={card.num} className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-100">
                <div className={`${card.bg} p-5 sm:p-6 flex justify-between items-start border-b`}>
                  <span className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center shadow-2xs text-slate-700 font-bold">
                    {card.num}
                  </span>
                  <span className="text-2xl font-extrabold text-slate-300">{card.num}</span>
                </div>
                <div className="p-5 sm:p-6">
                  <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${card.tagColor}`}>
                    {card.tag}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-800 mt-3">{card.title}</h3>
                  <p className="text-xs text-slate-400 mt-4 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {card.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* KONTEN TAB 4: PROFIL */}
      {activeTab === 'profil' && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6">
          <div>
            <span className="text-[11px] font-bold text-blue-600 uppercase">AKUN & ANAK</span>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">Profil Keluarga</h2>
          </div>

          <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center text-lg">
                {(user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm sm:text-base">{user?.name}</h3>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="text-xs font-bold border border-rose-200 text-rose-600 hover:bg-rose-50 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar Akun
            </button>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-600">
              {userChildren.length} anak terdaftar
            </span>
            <button
              onClick={() => setShowAddChildModal(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Anak
            </button>
          </div>

          {userChildren.map((kid) => (
            <div key={kid.id} className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-blue-100 text-blue-700 font-extrabold flex items-center justify-center text-lg">
                    {kid.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-sm sm:text-base">{kid.name}</h3>
                    <p className="text-xs text-slate-500">
                      {kid.age || `${kid.ageYears || 7} tahun`} • {kid.gender || 'Laki-laki'}
                    </p>
                  </div>
                </div>
                {selectedChild === kid.name ? (
                  <span className="text-[10px] font-extrabold bg-blue-100 text-blue-700 px-3 py-1 rounded-full">
                    Sedang Aktif
                  </span>
                ) : (
                  <button
                    onClick={() => {
                      setSelectedChild(kid.name);
                      setActiveChild(kid);
                    }}
                    className="text-xs font-bold text-blue-600 hover:underline"
                  >
                    Pilih Profil Ini
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mt-5 pt-5 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">BERAT BADAN</span>
                  <span className="font-extrabold text-slate-800 text-sm">{kid.weightKg || 22.0} kg</span>
                </div>
                <div>
                  <span className="text-slate-400 block">ID PERANGKAT</span>
                  <span className="font-extrabold text-slate-800 text-sm">
                    {kid.deviceId || sensorData.device_id} (4 Pad 60×60)
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">STATUS KONEKSI</span>
                  <span className={`font-extrabold text-sm ${isConnected ? 'text-emerald-600' : 'text-amber-600'}`}>
                    ● {isConnected ? 'ESP32 Terhubung' : 'Siap Simulasi'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </main>
      )}

      {/* MODAL PRA-LATIHAN RESPONSIF */}
      {showSetupModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-3xl p-5 sm:p-7 w-full max-w-md max-h-[92dvh] overflow-y-auto shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setShowSetupModal(false)}
              className="absolute top-4 right-4 sm:top-5 sm:right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-white font-extrabold mb-3">
              K
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">Siapa yang akan berlatih?</h3>
            <p className="text-xs text-slate-500 mt-1">Pilih profil, target pad, dan mode latihan sebelum memulai.</p>

            <div
              className={`mt-4 p-3 sm:p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${isConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">
                    {isConnected
                      ? `Karpet Terhubung (${sensorData.pressure_kg} kg)`
                      : 'Mode Simulasi (ESP32 Belum Konek)'}
                  </p>
                  <p className="text-[10px] opacity-80 truncate">ESP32 DevKit V1 • Multi-Pad Load Cell HX711</p>
                </div>
              </div>
              {isConnected && (
                <button
                  onClick={sendTare}
                  className="shrink-0 bg-white px-2.5 py-1 rounded-lg text-[10px] font-extrabold shadow-2xs flex items-center gap-1 hover:bg-emerald-100 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Nol-kan
                </button>
              )}
            </div>

            {/* PENGATURAN AMBANG BEBAN SENSOR ESP32 */}
            <div className="mt-3.5">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  SENSITIVITAS PIJAKAN (THRESHOLD)
                </label>
                <span className="text-[10px] font-bold text-emerald-600">
                  {padSensitivity} kg (Responsif)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {[
                  { kg: 4, label: 'Balita (4kg)' },
                  { kg: 8, label: 'Standar (8kg)' },
                  { kg: 15, label: 'Anak Besar (15kg)' },
                ].map((s) => (
                  <button
                    key={s.kg}
                    type="button"
                    onClick={() => {
                      setPadSensitivity(s.kg);
                      sendSensitivity(s.kg);
                    }}
                    className={`py-2 px-1 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${padSensitivity === s.kg
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700 ring-2 ring-emerald-100'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">PROFIL ANAK</label>
              <select
                value={selectedChild}
                onChange={(e) => {
                  setSelectedChild(e.target.value);
                  const matched = userChildren.find((k) => k.name === e.target.value);
                  if (matched) setActiveChild(matched);
                }}
                className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-slate-50 focus:outline-none"
              >
                {userChildren && userChildren.length > 0 ? (
                  userChildren.map((kid) => (
                    <option key={kid.id} value={kid.name}>
                      {kid.name} ({kid.age || `${kid.ageYears || 7} tahun`} • {kid.weightKg || 22} kg)
                    </option>
                  ))
                ) : (
                  <option value="Hanafi">Hanafi (7 tahun 4 bulan • 23.5 kg)</option>
                )}
              </select>
            </div>

            {/* PILIH TARGET PAD PIJAKAN (BISA KUNCI PAD TERTENTU SAAT PERAKITAN ATAU ACAK) */}
            <div className="mt-4">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  TARGET PAD LATIHAN
                </label>
                <span className="text-[10px] font-bold text-blue-600">
                  {selectedDirection === 'ACAK' ? 'Semua Pad (Acak 4 Arah)' : `Kunci: Hanya Pad ${selectedDirection}`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 mt-1.5">
                {[
                  { id: 'KIRI', label: 'Kiri' },
                  { id: 'ATAS', label: 'Atas' },
                  { id: 'BAWAH', label: 'Bawah' },
                  { id: 'KANAN', label: 'Kanan' },
                  { id: 'ACAK', label: 'Acak' },
                ].map((dir) => (
                  <button
                    key={dir.id}
                    type="button"
                    onClick={() => setSelectedDirection(dir.id)}
                    className={`py-2 px-1 rounded-xl border text-[11px] font-extrabold transition ${selectedDirection === dir.id
                        ? 'bg-blue-50/80 border-blue-400 text-blue-700 ring-2 ring-blue-100'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    {dir.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                PILIH MODE LATIHAN
              </label>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mt-1.5">
                <button
                  onClick={() => setGameMode('visual')}
                  className={`p-3 sm:p-3.5 rounded-2xl border text-left transition ${gameMode === 'visual'
                      ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-100'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                >
                  <p className="text-xs font-extrabold text-slate-800">Visual & Suara</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">4 instruksi santai tanpa batas waktu</p>
                </button>

                <button
                  onClick={() => setGameMode('challenge')}
                  className={`p-3 sm:p-3.5 rounded-2xl border text-left transition ${gameMode === 'challenge'
                      ? 'bg-pink-50/70 border-pink-400 ring-2 ring-pink-100'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                >
                  <p className="text-xs font-extrabold text-slate-800">Tantangan Terukur</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Target langkah + batas 3 dtk/panel</p>
                </button>
              </div>
            </div>

            {gameMode === 'visual' ? (
              <div className="mt-4 bg-blue-50/60 border border-blue-100 px-4 py-2.5 rounded-xl flex justify-between items-center text-xs">
                <span className="text-slate-600">Jumlah instruksi</span>
                <span className="font-bold text-blue-600">
                  4x {selectedDirection === 'ACAK' ? 'acak' : selectedDirection}
                </span>
              </div>
            ) : (
              <div className="mt-4 bg-pink-50/60 border border-pink-100 px-3.5 sm:px-4 py-3 rounded-xl space-y-2 text-xs">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-700 font-semibold">Target jumlah instruksi</span>
                  <div className="flex gap-1.5">
                    {[6, 8, 10].map((num) => (
                      <button
                        key={num}
                        onClick={() => setChallengeTargetCount(num)}
                        className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] transition ${challengeTargetCount === num
                            ? 'bg-pink-600 text-white shadow-2xs'
                            : 'bg-white text-pink-700 border border-pink-200 hover:bg-pink-100'
                          }`}
                      >
                        {num}x
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[10px] text-pink-700">
                  ⚡ Batas waktu <b>3,0 detik</b> per injakan • Otomatis lanjut jika waktu habis.
                </p>
              </div>
            )}

            <button
              onClick={startNewGame}
              className="w-full mt-5 py-3.5 rounded-2xl text-white font-extrabold text-sm bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 hover:opacity-95 shadow-lg shadow-purple-200 transition cursor-pointer"
            >
              ▶ Mulai Permainan Sekarang
            </button>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH PROFIL ANAK */}
      {showAddChildModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-3xl p-5 sm:p-7 w-full max-w-sm shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setShowAddChildModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-white font-extrabold mb-3">
              <Plus className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">Tambah Profil Anak</h3>
            <p className="text-xs text-slate-500 mt-1">Daftarkan anak untuk memantau sesi latihan motoriknya.</p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newChildName.trim()) return;
                const added = addChild({
                  name: newChildName.trim(),
                  age: newChildAge || '6 tahun',
                  weightKg: Number(newChildWeight) || 20,
                  gender: 'Laki-laki',
                });
                if (added) {
                  setSelectedChild(added.name);
                }
                setNewChildName('');
                setShowAddChildModal(false);
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">
                  Nama Anak *
                </label>
                <input
                  type="text"
                  value={newChildName}
                  onChange={(e) => setNewChildName(e.target.value)}
                  placeholder="contoh: Rayyan"
                  required
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">
                    Usia
                  </label>
                  <input
                    type="text"
                    value={newChildAge}
                    onChange={(e) => setNewChildAge(e.target.value)}
                    placeholder="6 tahun"
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">
                    Berat Badan (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={newChildWeight}
                    onChange={(e) => setNewChildWeight(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-3 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition cursor-pointer"
              >
                Simpan Profil Anak
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}