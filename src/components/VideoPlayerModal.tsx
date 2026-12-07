import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  RotateCcw,
  RotateCw,
  Settings,
  Check,
  Subtitles,
  Download,
  ChevronLeft,
  ChevronRight,
  Film,
} from 'lucide-react';
import { SharedFile } from '../types';
import {
  getActiveSubtitleCue,
  synthesizePlayableVideoUrl,
} from '../utils/localMediaSynthesizer';
import { triggerFileDownload } from '../utils/fileHelpers';

interface VideoPlayerModalProps {
  file: SharedFile | null;
  playlist?: SharedFile[];
  onSelectVideo?: (file: SharedFile) => void;
  onClose: () => void;
  lang: 'ar' | 'en';
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  file,
  playlist = [],
  onSelectVideo,
  onClose,
  lang,
}) => {
  const isAr = lang === 'ar';
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [mediaError, setMediaError] = useState(false);
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null);
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);

  const primarySrc =
    file?.url && file.url !== '#'
      ? file.url
      : 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

  const activeSrc = fallbackSrc || primarySrc;

  const videoList = playlist.filter(
    (f) => f.category === 'video' || f.category === 'videos'
  );
  const currentIndex = file ? videoList.findIndex((v) => v.id === file.id) : -1;

  useEffect(() => {
    setMediaError(false);
    setFallbackSrc(null);
    setUsingLocalFallback(false);
    setCurrentTime(0);
    setDuration(0);
  }, [file]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
      setMediaError(false);
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    };
    const handleEnded = () => setIsPlaying(false);
    const handleError = async () => {
      if (!fallbackSrc) {
        const localUrl = await synthesizePlayableVideoUrl(
          file?.name || 'Gharb Share Stream',
          file?.thumbnailUrl
        );
        if (localUrl) {
          setFallbackSrc(localUrl);
          setUsingLocalFallback(true);
          setMediaError(false);
          return;
        }
      }
      setIsPlaying(false);
      setMediaError(true);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
  }, [file, fallbackSrc]);

  const togglePlay = () => {
    if (!videoRef.current || mediaError) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
        });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    setIsMuted(newVol === 0);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    if (isMuted) {
      videoRef.current.volume = volume || 0.5;
      setIsMuted(false);
    } else {
      videoRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const handleSkip = (seconds: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(
      0,
      Math.min(videoRef.current.currentTime + seconds, duration || 100)
    );
  };

  const setSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSpeedMenu(false);
  };

  const toggleFullScreen = () => {
    if (!videoRef.current) return;
    if (!document.fullscreenElement) {
      videoRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleSelectOffset = (offset: number) => {
    if (videoList.length <= 1 || !onSelectVideo || currentIndex < 0) return;
    const nextIdx = (currentIndex + offset + videoList.length) % videoList.length;
    onSelectVideo(videoList[nextIdx]);
  };

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 pb-20 animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl max-h-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Top bar inside player */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-950/90 border-b border-slate-800/80 z-10 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-4 h-4 text-cyan-400 shrink-0" />
            <h3 className="text-sm md:text-base font-semibold text-white truncate max-w-md">
              {file?.name || (isAr ? 'مشغل الفيديو المدمج - غارب شار' : 'Built-in Video Player')}
            </h3>
            <span className="hidden sm:inline-block text-xs font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              {usingLocalFallback ? 'Local WebM Stream' : file?.resolution || '4K UHD'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {file && (
              <button
                type="button"
                onClick={() => triggerFileDownload(file)}
                className="min-h-[40px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title={isAr ? 'تنزيل الفيديو' : 'Download'}
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isAr ? 'تنزيل' : 'Save'}</span>
              </button>
            )}
            <button
              onClick={onClose}
              type="button"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title={isAr ? 'إغلاق المشغل' : 'Close Player'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Video Canvas Container */}
        <div className="relative aspect-video bg-black flex items-center justify-center group overflow-hidden">
          {!mediaError ? (
            <video
              ref={videoRef}
              src={activeSrc}
              poster={file?.thumbnailUrl}
              loop={usingLocalFallback}
              className="w-full h-full object-contain cursor-pointer"
              onClick={togglePlay}
              playsInline
            />
          ) : (
            <div className="relative w-full h-full flex flex-col items-center justify-center text-center p-6">
              {file?.thumbnailUrl && (
                <img
                  src={file.thumbnailUrl}
                  alt={file.name}
                  className="absolute inset-0 w-full h-full object-cover opacity-40"
                />
              )}
              <div className="relative z-10 bg-slate-950/90 border border-slate-700 rounded-2xl p-4 max-w-sm space-y-2 backdrop-blur-md">
                <p className="text-sm font-bold text-white">
                  {isAr ? 'تعذر تشغيل ترميز الفيديو مباشرة في المتصفح' : 'Video codec unavailable in browser'}
                </p>
                <p className="text-xs text-slate-300">
                  {isAr
                    ? 'يمكنك تنزيل الملف أو مشاركته مباشرة مع الأجهزة المتصلة لتشغيله عبر المشغل المحلي.'
                    : 'Download or beam this file to open it on a local native player.'}
                </p>
                {file && (
                  <button
                    type="button"
                    onClick={() => triggerFileDownload(file)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isAr ? 'تنزيل الفيديو الآن' : 'Download Video'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Timed Subtitles Overlay synced to currentTime */}
          {subtitlesEnabled && isPlaying && !mediaError && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/75 backdrop-blur-sm px-4 py-1.5 rounded-lg text-xs md:text-sm text-yellow-300 font-semibold max-w-[90%] text-center">
              {getActiveSubtitleCue(currentTime, isAr)}
            </div>
          )}

          {/* Large Center Play/Pause button on pause */}
          {!isPlaying && !mediaError && (
            <button
              type="button"
              onClick={togglePlay}
              className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-cyan-500/90 hover:bg-cyan-400 text-slate-950 flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
            >
              <Play className="w-8 h-8 fill-current ml-1" />
            </button>
          )}

          {/* Speed Menu Popover */}
          {showSpeedMenu && (
            <div className="absolute bottom-4 right-4 bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-xl z-20 flex flex-col gap-1 text-xs">
              <span className="px-3 py-1 font-semibold text-slate-400 border-b border-slate-800">
                {isAr ? 'سرعة التشغيل' : 'Playback Speed'}
              </span>
              {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`flex items-center justify-between px-3 py-1.5 rounded hover:bg-slate-800 transition-colors cursor-pointer ${
                    playbackSpeed === s ? 'text-cyan-400 font-bold bg-cyan-950/40' : 'text-slate-200'
                  }`}
                >
                  <span>{s}x</span>
                  {playbackSpeed === s && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Video Control Bar */}
        <div className="p-4 bg-slate-950 border-t border-slate-800/80 flex flex-col gap-2.5">
          {/* Progress Timeline Slider */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-400 min-w-[42px] text-left tabular-nums">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min="0"
              max={duration || 100}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400 hover:h-2 transition-all"
            />
            <span className="text-xs font-mono text-slate-500 min-w-[42px] text-right tabular-nums">
              {formatTime(duration)}
            </span>
          </div>

          {/* Playback Action Buttons */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5">
              {videoList.length > 1 && onSelectVideo && (
                <button
                  type="button"
                  onClick={() => handleSelectOffset(-1)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title={isAr ? 'الفيديو السابق' : 'Previous Video'}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={togglePlay}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors cursor-pointer"
                title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
              </button>

              {videoList.length > 1 && onSelectVideo && (
                <button
                  type="button"
                  onClick={() => handleSelectOffset(1)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title={isAr ? 'الفيديو التالي' : 'Next Video'}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSkip(-10)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isAr ? 'ترجيع 10 ثوانٍ' : 'Rewind 10s'}
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleSkip(10)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isAr ? 'تقديم 10 ثوانٍ' : 'Forward 10s'}
              >
                <RotateCw className="w-4 h-4" />
              </button>

              {/* Volume Slider */}
              <div className="flex items-center gap-1.5 ml-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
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
                  onChange={handleVolumeChange}
                  className="w-16 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>
            </div>

            {/* Right Side Options: Subtitles, Speed, Fullscreen */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
                className={`min-h-[38px] flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  subtitlesEnabled
                    ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700'
                    : 'text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                <Subtitles className="w-3.5 h-3.5" />
                <span>{isAr ? 'الترجمة' : 'Subtitles'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-mono font-medium text-slate-300 bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                <span>{playbackSpeed}x</span>
              </button>

              <button
                type="button"
                onClick={toggleFullScreen}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isAr ? 'ملء الشاشة' : 'Fullscreen'}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
