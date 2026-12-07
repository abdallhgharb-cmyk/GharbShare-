import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  Disc3,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { SharedFile } from '../types';
import { getOfflineSampleAudioUrl } from '../utils/localMediaSynthesizer';

interface AudioPlayerDrawerProps {
  file: SharedFile | null;
  playlist?: SharedFile[];
  onSelectTrack?: (file: SharedFile) => void;
  onClose: () => void;
  lang: 'ar' | 'en';
}

export const AudioPlayerDrawer: React.FC<AudioPlayerDrawerProps> = ({
  file,
  playlist = [],
  onSelectTrack,
  onClose,
  lang,
}) => {
  const isAr = lang === 'ar';
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [usingFallbackAudio, setUsingFallbackAudio] = useState(false);

  const audioTracks = playlist.filter(
    (f) => f.category === 'audio' || f.category === 'music'
  );
  const currentIdx = file ? audioTracks.findIndex((t) => t.id === file.id) : -1;

  const primarySrc =
    file?.url && file.url !== '#'
      ? file.url
      : getOfflineSampleAudioUrl();

  const audioSrc = usingFallbackAudio ? getOfflineSampleAudioUrl() : primarySrc;

  useEffect(() => {
    setAudioError(false);
    setUsingFallbackAudio(false);
    setCurrentTime(0);
    setDuration(0);
  }, [file]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
      setAudioError(false);
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    };
    const handleEnded = () => {
      if (audioTracks.length > 1 && onSelectTrack && currentIdx >= 0) {
        onSelectTrack(audioTracks[(currentIdx + 1) % audioTracks.length]);
      } else {
        setIsPlaying(false);
      }
    };
    const handleError = () => {
      if (!usingFallbackAudio && primarySrc !== getOfflineSampleAudioUrl()) {
        setUsingFallbackAudio(true);
        return;
      }
      setIsPlaying(false);
      setAudioError(true);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [file, usingFallbackAudio, primarySrc, audioTracks.length, currentIdx, onSelectTrack]);

  const togglePlay = () => {
    if (!audioRef.current || audioError) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
        });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume || 0.5;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const handlePrevOrRewind = () => {
    if (audioTracks.length > 1 && onSelectTrack && currentIdx >= 0 && currentTime < 3) {
      onSelectTrack(audioTracks[(currentIdx - 1 + audioTracks.length) % audioTracks.length]);
    } else if (audioRef.current) {
      audioRef.current.currentTime = Math.max(0, currentTime - 10);
    }
  };

  const handleNextOrForward = () => {
    if (audioTracks.length > 1 && onSelectTrack && currentIdx >= 0) {
      onSelectTrack(audioTracks[(currentIdx + 1) % audioTracks.length]);
    } else if (audioRef.current) {
      audioRef.current.currentTime = Math.min(duration || 100, currentTime + 10);
    }
  };

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!file) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:w-96 z-40 animate-in slide-in-from-bottom-6 duration-300">
      <audio
        ref={audioRef}
        src={audioSrc}
        playsInline
        loop={usingFallbackAudio}
      />

      <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-3.5 shadow-2xl backdrop-blur-xl flex flex-col gap-2.5 text-slate-900 dark:text-white">
        {/* Header row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPlaying
                  ? 'bg-cyan-500 text-slate-950 animate-spin-slow'
                  : 'bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400'
              }`}
            >
              <Disc3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs md:text-sm font-bold text-slate-900 dark:text-white truncate">
                {file.name}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {audioError
                  ? isAr
                    ? 'مصدر الصوت غير مدعوم في المعاينة'
                    : 'Audio source unavailable in preview'
                  : usingFallbackAudio
                  ? isAr
                    ? 'تشغيل النغمة الاختبارية المحلية (Express WAV)'
                    : 'Playing local Express WAV stream'
                  : isAr
                  ? 'مشغل الصوتيات الشبكي • 320 kbps'
                  : 'Network Audio Player • 320 kbps'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(!isMinimized)}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={isMinimized ? 'توسيع' : 'تصغير'}
            >
              {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Visualizer & Controls (hidden when minimized) */}
        {!isMinimized && (
          <>
            {/* Audio Equalizer Bars */}
            <div className="flex items-end justify-center gap-1 h-6 px-4 bg-slate-100 dark:bg-slate-950/60 rounded-lg py-1 border border-slate-200 dark:border-slate-800">
              {[40, 75, 55, 90, 65, 80, 100, 70, 45, 85, 60, 95, 50, 70, 40].map((h, i) => (
                <div
                  key={i}
                  className={`w-1 rounded-full transition-all duration-150 ${
                    isPlaying ? 'bg-cyan-500 dark:bg-cyan-400' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={{
                    height: isPlaying
                      ? `${Math.max(15, Math.abs(h * Math.sin(currentTime * 4 + i)) % 100)}%`
                      : '20%',
                  }}
                />
              ))}
            </div>

            {/* Seek Bar */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 min-w-[34px] tabular-nums">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min="0"
                max={duration || 100}
                step="0.1"
                value={currentTime}
                onChange={handleSeek}
                className="w-full h-1 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 hover:h-1.5 transition-all"
              />
              <span className="text-[10px] font-mono text-slate-500 min-w-[34px] text-right tabular-nums">
                {formatTime(duration)}
              </span>
            </div>

            {/* Controls Bar */}
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-500" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolume}
                  className="w-14 h-1 bg-slate-200 dark:bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
                />
              </div>

              {/* Central Play/Next/Prev */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevOrRewind}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title={audioTracks.length > 1 ? 'المقطع السابق' : 'ترجيع 10 ثوانٍ'}
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  className="min-h-[40px] min-w-[40px] rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center font-bold transition-transform active:scale-95 shadow-md shadow-cyan-500/20 cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleNextOrForward}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title={audioTracks.length > 1 ? 'المقطع التالي' : 'تقديم 10 ثوانٍ'}
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400/90 tabular-nums">
                {audioTracks.length > 1 && currentIdx >= 0
                  ? `${currentIdx + 1}/${audioTracks.length}`
                  : 'Gharb Audio'}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
