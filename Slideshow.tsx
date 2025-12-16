import { useState, useEffect, useCallback, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import { ArrowLeft, Pause, Play, SkipForward, Settings, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MediaFile {
  id: number;
  filename: string;
  fileType: "photo" | "video";
  mimeType: string;
  url: string;
  displayDuration: number;
  isActive: boolean;
}

export default function Slideshow() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [lastCheckTime, setLastCheckTime] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Query for active media files
  const { data: mediaFiles, refetch } = trpc.media.listActive.useQuery(undefined, {
    refetchInterval: 10000, // Check for new files every 10 seconds
  });

  // Query for settings
  const { data: settings } = trpc.settings.get.useQuery();

  // CEC mutation
  const turnOnTvMutation = trpc.cec.turnOnTv.useMutation();

  // Shuffle array helper
  const shuffleArray = useCallback(<T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, []);

  // Get ordered media files
  const orderedFiles = useCallback((): MediaFile[] => {
    if (!mediaFiles || mediaFiles.length === 0) return [];
    if (settings?.shuffleOrder) {
      return shuffleArray(mediaFiles);
    }
    return mediaFiles;
  }, [mediaFiles, settings?.shuffleOrder, shuffleArray]);

  const files = orderedFiles();
  const currentFile = files[currentIndex];

  // Go to next slide
  const nextSlide = useCallback(() => {
    if (!files || files.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % files.length);
  }, [files]);

  // Go to previous slide
  const prevSlide = useCallback(() => {
    if (!files || files.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + files.length) % files.length);
  }, [files]);

  // Handle photo timer
  useEffect(() => {
    if (!isPlaying || !currentFile || currentFile.fileType !== "photo") return;

    const timer = setTimeout(() => {
      nextSlide();
    }, currentFile.displayDuration * 1000);

    return () => clearTimeout(timer);
  }, [isPlaying, currentFile, nextSlide]);

  // Handle video end
  const handleVideoEnd = useCallback(() => {
    nextSlide();
  }, [nextSlide]);

  // Auto-play video when it becomes current
  useEffect(() => {
    if (currentFile?.fileType === "video" && videoRef.current && isPlaying) {
      videoRef.current.play().catch(console.error);
    }
  }, [currentFile, isPlaying]);

  // Check for new files and turn on TV if needed
  useEffect(() => {
    if (!mediaFiles || mediaFiles.length === 0) return;

    const latestFile = mediaFiles[mediaFiles.length - 1];
    const latestTime = latestFile?.createdAt?.toString();

    if (lastCheckTime && latestTime && latestTime !== lastCheckTime) {
      // New file detected
      if (settings?.cecTurnOnTv) {
        turnOnTvMutation.mutate();
      }
      if (settings?.autoStartOnNewContent) {
        setIsPlaying(true);
      }
    }

    setLastCheckTime(latestTime || null);
  }, [mediaFiles, lastCheckTime, settings, turnOnTvMutation]);

  // Hide controls after inactivity
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 3000);
  }, [isPlaying]);

  useEffect(() => {
    const handleMouseMove = () => resetControlsTimeout();
    const handleKeyDown = (e: KeyboardEvent) => {
      resetControlsTimeout();
      switch (e.key) {
        case " ":
        case "k":
          setIsPlaying((p) => !p);
          break;
        case "ArrowRight":
        case "n":
          nextSlide();
          break;
        case "ArrowLeft":
        case "p":
          prevSlide();
          break;
        case "m":
          setIsMuted((m) => !m);
          break;
        case "Escape":
          window.location.href = "/";
          break;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("keydown", handleKeyDown);
    resetControlsTimeout();

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("keydown", handleKeyDown);
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [resetControlsTimeout, nextSlide, prevSlide]);

  // Empty state
  if (!files || files.length === 0) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <div className="text-center text-white">
          <div className="text-6xl mb-6">📷</div>
          <h2 className="text-2xl font-bold mb-4">No hay contenido</h2>
          <p className="text-gray-400 mb-6">
            Sube fotos o videos desde la página principal
          </p>
          <Link href="/">
            <Button variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Volver al inicio
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="fixed inset-0 bg-black cursor-none"
      onClick={resetControlsTimeout}
    >
      {/* Media Display */}
      <div className="absolute inset-0 flex items-center justify-center">
        {currentFile.fileType === "photo" ? (
          <img
            key={currentFile.id}
            src={currentFile.url}
            alt={currentFile.filename}
            className={`max-w-full max-h-full object-contain transition-opacity duration-500 ${
              settings?.transitionEffect === "fade" ? "animate-in fade-in duration-500" : ""
            } ${
              settings?.transitionEffect === "slide" ? "animate-in slide-in-from-right duration-500" : ""
            }`}
          />
        ) : (
          <video
            key={currentFile.id}
            ref={videoRef}
            src={currentFile.url}
            className={`max-w-full max-h-full object-contain ${
              settings?.transitionEffect === "fade" ? "animate-in fade-in duration-500" : ""
            }`}
            muted={isMuted}
            onEnded={handleVideoEnd}
            playsInline
            autoPlay={isPlaying}
          />
        )}
      </div>

      {/* Progress Bar */}
      {currentFile.fileType === "photo" && isPlaying && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
          <div 
            className="h-full bg-primary transition-all ease-linear"
            style={{
              animation: `progress ${currentFile.displayDuration}s linear`,
            }}
          />
        </div>
      )}

      {/* Controls Overlay */}
      <div 
        className={`absolute inset-0 transition-opacity duration-300 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Top Bar */}
        <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/60 to-transparent">
          <div className="flex items-center justify-between">
            <Link href="/">
              <Button variant="ghost" className="text-white hover:bg-white/20">
                <ArrowLeft className="h-5 w-5 mr-2" />
                Volver
              </Button>
            </Link>
            <div className="text-white text-sm">
              {currentIndex + 1} / {files.length}
            </div>
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/60 to-transparent">
          <div className="flex items-center justify-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-12 w-12"
              onClick={prevSlide}
            >
              <SkipForward className="h-6 w-6 rotate-180" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-16 w-16"
              onClick={() => setIsPlaying(!isPlaying)}
            >
              {isPlaying ? (
                <Pause className="h-8 w-8" />
              ) : (
                <Play className="h-8 w-8" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-12 w-12"
              onClick={nextSlide}
            >
              <SkipForward className="h-6 w-6" />
            </Button>

            {currentFile.fileType === "video" && (
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20 h-12 w-12"
                onClick={() => setIsMuted(!isMuted)}
              >
                {isMuted ? (
                  <VolumeX className="h-6 w-6" />
                ) : (
                  <Volume2 className="h-6 w-6" />
                )}
              </Button>
            )}
          </div>

          {/* File info */}
          <div className="text-center mt-4 text-white/70 text-sm">
            {currentFile.filename}
            {currentFile.fileType === "photo" && (
              <span className="ml-2">• {currentFile.displayDuration}s</span>
            )}
          </div>
        </div>

        {/* Keyboard shortcuts hint */}
        <div className="absolute bottom-4 right-4 text-white/40 text-xs">
          Espacio: Play/Pausa • ←→: Navegar • M: Mute • Esc: Salir
        </div>
      </div>

      {/* CSS for progress animation */}
      <style>{`
        @keyframes progress {
          from { width: 0%; }
          to { width: 100%; }
        }
      `}</style>
    </div>
  );
}
