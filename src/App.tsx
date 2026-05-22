import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, SkipBack, SkipForward, Clock, Moon, ListMusic, Plus, Trash2, FolderPlus, GripVertical, Heart, Edit2, AlignLeft, Image as ImageIcon, Languages, Loader2, Home, Search, Library as LibraryIcon, User, ChevronDown, Maximize2, ArrowLeft, X, PlusCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactPlayer from 'react-player/youtube';
import { PLAYLIST } from './data';
import { formatTime } from './utils';
import { TimerOption, Track, PlaylistData, LyricLine } from './types';

export default function App() {
  const [playlists, setPlaylists] = useState<PlaylistData[]>([
    { id: 'default', name: 'SleepTune Mặc định', tracks: PLAYLIST },
    { id: 'favorites', name: 'Yêu thích ❤️', tracks: [] }
  ]);
  const [activePlaylistId, setActivePlaylistId] = useState('default');
  
  const activePlaylist = playlists.find(p => p.id === activePlaylistId) || playlists[0];
  const tracks = activePlaylist.tracks;

  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [timerRemaining, setTimerRemaining] = useState<number | null>(null);
  const [showTimerMenu, setShowTimerMenu] = useState(false);
  const [customTimerStr, setCustomTimerStr] = useState("");
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [showLyrics, setShowLyrics] = useState(false);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [editTrackCover, setEditTrackCover] = useState("");
  const [editTrackLyrics, setEditTrackLyrics] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);

  const [currentTab, setCurrentTab] = useState<'home' | 'search' | 'library'>('home');
  const [searchQuery, setSearchQuery] = useState("");
  const [externalResults, setExternalResults] = useState<Track[]>([]);
  const [isSearchingExternal, setIsSearchingExternal] = useState(false);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);

  const [downloadingYoutubeTrack, setDownloadingYoutubeTrack] = useState<{track: Track, progressing: boolean} | null>(null);
  const [targetPlaylistIdForDownload, setTargetPlaylistIdForDownload] = useState<string>('default');

  const handleDownloadYoutubeTrack = async () => {
    if (!downloadingYoutubeTrack || !targetPlaylistIdForDownload) return;
    setDownloadingYoutubeTrack(prev => prev ? {...prev, progressing: true} : null);
    
    setTimeout(() => {
       const trackToSave = { 
           ...downloadingYoutubeTrack.track, 
           url: `https://www.youtube.com/watch?v=${downloadingYoutubeTrack.track.id}` 
       };
       
       setPlaylists(prev => prev.map(pl => {
         if (pl.id === targetPlaylistIdForDownload) {
           return { ...pl, tracks: [trackToSave, ...pl.tracks] };
         }
         return pl;
       }));
       
       setDownloadingYoutubeTrack(null);
       setActivePlaylistId(targetPlaylistIdForDownload);
       setCurrentTab('library');
    }, 400); // Small UI delay to show progress state
  };

  const handleSearchExternal = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearchingExternal(true);
    try {
      const endpoint = `/api/youtube/search?q=${encodeURIComponent(searchQuery)}`;
      
      const res = await fetch(endpoint);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed");
      }
      setExternalResults(data);
    } catch (err: any) {
      console.error(err);
      alert(`Lỗi khi tìm kiếm YouTube: ` + err.message);
    } finally {
      setIsSearchingExternal(false);
    }
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playerRef = useRef<ReactPlayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const lyricContainerRef = useRef<HTMLDivElement>(null);

  const currentTrack = tracks[currentTrackIndex] || (tracks.length > 0 ? tracks[0] : null);
  const isYoutube = currentTrack?.url?.includes("youtube.com") || currentTrack?.url?.includes("youtu.be");

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const numBars = 50;
    let time = 0;
    const barHeights = new Array(numBars).fill(2);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      time += 0.05;

      const barWidth = canvas.width / numBars;

      for (let i = 0; i < numBars; i++) {
        if (isPlayingRef.current) {
          const targetHeight = 5 + Math.abs(Math.sin(time * 2 + i * 0.15)) * 12 + Math.random() * 8;
          barHeights[i] += (targetHeight - barHeights[i]) * 0.15;
        } else {
           barHeights[i] += (2 - barHeights[i]) * 0.1;
        }

        const h = Math.max(2, barHeights[i]);
        ctx.fillStyle = `rgba(168, 85, 247, ${h / 30 + 0.3})`;
        ctx.fillRect(i * barWidth + 1, canvas.height - h, barWidth - 2, h);
      }
    };

    draw();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  const lastScrolledLyricIndex = useRef(-1);

  useEffect(() => {
    if (showLyrics && currentTrack?.lyrics && lyricContainerRef.current) {
      const lyricIndex = currentTrack.lyrics.findIndex((line, idx) => {
        return progress >= line.time && (idx === currentTrack.lyrics!.length - 1 || progress < currentTrack.lyrics![idx + 1].time);
      });
      if (lyricIndex !== -1 && lyricIndex !== lastScrolledLyricIndex.current) {
        lastScrolledLyricIndex.current = lyricIndex;
        const els = lyricContainerRef.current.querySelectorAll('.lyric-line');
        if (els[lyricIndex]) {
          els[lyricIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (lyricIndex === -1 && progress < (currentTrack.lyrics[0]?.time || 0)) {
         lastScrolledLyricIndex.current = -1;
      }
    }
  }, [progress, showLyrics, currentTrack]);

  // Secure currentTrackIndex bound
  useEffect(() => {
    if (currentTrackIndex >= tracks.length && tracks.length > 0) {
      setCurrentTrackIndex(0);
    }
  }, [tracks.length, currentTrackIndex]);

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    setCurrentTrackIndex((prev) => (prev + 1) % tracks.length);
  }, [tracks.length]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    setCurrentTrackIndex((prev) => (prev - 1 + tracks.length) % tracks.length);
  }, [tracks.length]);

  // Unified Audio playback logic
  useEffect(() => {
    if (!audioRef.current || !currentTrack) return;

    if (isYoutube) {
      audioRef.current.pause();
      return;
    }

    // Only update source if it changed, to avoid reloading and interrupting playback
    if (audioRef.current.src && !audioRef.current.src.endsWith(currentTrack.url) && currentTrack.url) {
      audioRef.current.src = currentTrack.url;
      audioRef.current.load();
      setProgress(0);
    } else if (!audioRef.current.src && currentTrack.url) {
      // First time setting src
      audioRef.current.src = currentTrack.url;
      audioRef.current.load();
      setProgress(0);
    }

    if (isPlaying) {
      // Small timeout to allow loads to complete if they happened synchronously
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(e => {
          if (e.name !== 'AbortError') console.error("Play failed", e);
        });
      }
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentTrack?.url, isYoutube]);

  // MediaSession API setup
  useEffect(() => {
    if ('mediaSession' in navigator && currentTrack) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        artwork: [
          { src: currentTrack.coverUrl, sizes: '96x96', type: 'image/jpeg' },
          { src: currentTrack.coverUrl, sizes: '128x128', type: 'image/jpeg' },
          { src: currentTrack.coverUrl, sizes: '192x192', type: 'image/jpeg' },
          { src: currentTrack.coverUrl, sizes: '256x256', type: 'image/jpeg' },
          { src: currentTrack.coverUrl, sizes: '512x512', type: 'image/jpeg' }
        ]
      });
    }
  }, [currentTrack]);

  // MediaSession actions
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
      navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
      navigator.mediaSession.setActionHandler('nexttrack', handleNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime) {
          if (isYoutube && playerRef.current) {
            playerRef.current.seekTo(details.seekTime);
          } else if (audioRef.current) {
            audioRef.current.currentTime = details.seekTime;
          }
          setProgress(details.seekTime);
        }
      });
    }
  }, [handleNext, handlePrev, isYoutube]);

  // Sleep Timer countdown
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (timerRemaining !== null && timerRemaining > 0) {
      interval = setInterval(() => {
        setTimerRemaining(prev => {
          if (prev === null || prev <= 1) {
            setIsPlaying(false);
            return null; // Timer finished
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerRemaining === 0) {
      setIsPlaying(false);
      setTimerRemaining(null);
    }

    return () => clearInterval(interval);
  }, [timerRemaining]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setProgress(audioRef.current.currentTime);
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleEnded = () => {
    handleNext();
  };

  const togglePlay = () => setIsPlaying(!isPlaying);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (isYoutube && playerRef.current) {
      playerRef.current.seekTo(val);
      setProgress(val);
    } else if (audioRef.current) {
      audioRef.current.currentTime = val;
      setProgress(val);
    }
  };

  const setTimer = (mins: TimerOption) => {
    if (mins === 0) {
      setTimerRemaining(null);
    } else {
      setTimerRemaining(Number(mins) * 60);
    }
    setShowTimerMenu(false);
  };

  const formatTimerRemaining = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      const newTrackId = Date.now().toString();
      const newTrack: Track = {
        id: newTrackId,
        title: file.name.replace(/\.[^/.]+$/, ""),
        artist: "Đang phân tích...",
        url: url,
        coverUrl: "https://images.unsplash.com/photo-1614149162883-504ce4d13909?auto=format&fit=crop&q=80&w=400",
      };
      
      setPlaylists(prev => prev.map(pl => {
        if (pl.id === activePlaylistId) {
          return { ...pl, tracks: [...pl.tracks, newTrack] };
        }
        return pl;
      }));

      // Start analyzing
      const formData = new FormData();
      formData.append('audio', file);

      try {
        const response = await fetch('/api/analyze-audio', {
          method: 'POST',
          body: formData
        });
        
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
           const data = await response.json();
           if (response.ok && data && !data.error) {
              setPlaylists(prev => prev.map(pl => {
                  return {
                      ...pl,
                      tracks: pl.tracks.map(t => {
                          if (t.id === newTrackId) {
                              return {
                                  ...t,
                                  title: data.title && data.title !== 'Unknown' ? data.title : t.title,
                                  artist: data.artist && data.artist !== 'Unknown' ? data.artist : "Nhạc của bạn",
                                  lyrics: data.lyrics && data.lyrics.length > 0 ? data.lyrics : undefined
                              };
                          }
                          return t;
                      })
                  };
              }));
           } else {
              throw new Error(data.error || "Analysis failed");
           }
        } else {
           const text = await response.text();
           throw new Error(`Server returned non-JSON response (status ${response.status})`);
        }
      } catch (err) {
        console.error("Analysis failed", err);
        // Revert artist string on failure
        setPlaylists(prev => prev.map(pl => {
             return {
                 ...pl,
                 tracks: pl.tracks.map(t => t.id === newTrackId ? { ...t, artist: "Nhạc của bạn" } : t)
             };
        }));
      }
    }
    // reset selection
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleTranslateLyrics = async () => {
    if (!currentTrack || !currentTrack.lyrics || currentTrack.lyrics.length === 0) return;
    setIsTranslating(true);
    try {
      const response = await fetch('/api/translate-lyrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lyrics: currentTrack.lyrics })
      });
      const contentType = response.headers.get("content-type");
      if (response.ok && contentType && contentType.includes("application/json")) {
        const data = await response.json();
        if (data && Array.isArray(data)) {
          setPlaylists(prev => prev.map(pl => {
            return {
                ...pl,
                tracks: pl.tracks.map(t => {
                    if (t.id === currentTrack.id && t.lyrics) {
                        return {
                            ...t,
                            lyrics: t.lyrics.map((l, i) => ({
                                ...l,
                                translation: data[i]?.translation || l.translation
                            }))
                        };
                    }
                    return t;
                })
            };
          }));
        }
      } else {
        console.error("Translation API failed", await response.text().catch(() => ""));
      }
    } catch (e) {
      console.error("Translation failed", e);
    } finally {
      setIsTranslating(false);
    }
  };

  const toggleLike = (track: Track) => {
    setPlaylists(prev => {
      let favIdx = prev.findIndex(p => p.id === 'favorites');
      if (favIdx === -1) {
        prev = [...prev, { id: 'favorites', name: 'Yêu thích ❤️', tracks: [] }];
        favIdx = prev.length - 1;
      }
      
      const newPlaylists = [...prev];
      const favPl = { ...newPlaylists[favIdx] };
      
      const isLiked = favPl.tracks.some(t => t.id === track.id);
      if (isLiked) {
        favPl.tracks = favPl.tracks.filter(t => t.id !== track.id);
      } else {
        favPl.tracks = [...favPl.tracks, track];
      }
      newPlaylists[favIdx] = favPl;
      return newPlaylists;
    });
  };

  const isLiked = (trackId: string) => {
    const fav = playlists.find(p => p.id === 'favorites');
    if (!fav) return false;
    return fav.tracks.some(t => t.id === trackId);
  };

  const removeTrack = (e: React.MouseEvent, trackId: string) => {
    e.stopPropagation();
    setPlaylists(prev => prev.map(pl => {
      if (pl.id === activePlaylistId) {
        return { ...pl, tracks: pl.tracks.filter(t => t.id !== trackId) };
      }
      return pl;
    }));
  };

  const openTrackEditor = (e: React.MouseEvent, track: Track) => {
    e.stopPropagation();
    setEditingTrack(track);
    setEditTrackCover(track.coverUrl || '');
    
    // Convert lyrics back to text format if timestamps exist
    const lyricsStr = track.lyrics ? track.lyrics.map(l => {
      if (l.time === 0) return l.text;
      const m = Math.floor(l.time / 60).toString().padStart(2, '0');
      const s = Math.floor(l.time % 60).toString().padStart(2, '0');
      const ms = Math.floor((l.time % 1) * 100).toString().padStart(2, '0');
      return `[${m}:${s}.${ms}] ${l.text}`;
    }).join('\n') : '';
    setEditTrackLyrics(lyricsStr);
  };

  const saveEditedTrack = () => {
    if (!editingTrack) return;
    
    const lines = editTrackLyrics.split('\n');
    const parsedLyrics: LyricLine[] = [];
    const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;
    
    let hasValidTimestamps = false;

    lines.forEach(line => {
      const match = line.match(timeRegex);
      if (match) {
        hasValidTimestamps = true;
        const min = parseInt(match[1], 10);
        const sec = parseInt(match[2], 10);
        const msStr = match[3];
        const fraction = msStr.length === 2 ? parseInt(msStr, 10) / 100 : parseInt(msStr, 10) / 1000;
        parsedLyrics.push({
          time: min * 60 + sec + fraction,
          text: line.replace(timeRegex, '').trim()
        });
      } else if (line.trim()) {
        parsedLyrics.push({ time: 0, text: line.trim() });
      }
    });

    // Spread lyrics evenly if no valid timestamps was provided
    if (!hasValidTimestamps && parsedLyrics.length > 0) {
       const estimatedDuration = duration || 180;
       const interval = estimatedDuration / parsedLyrics.length;
       parsedLyrics.forEach((l, idx) => {
          l.time = idx * interval;
       });
    }

    // Preserve translations if possible
    if (editingTrack.lyrics) {
        parsedLyrics.forEach((l, i) => {
            if (editingTrack.lyrics![i] && editingTrack.lyrics![i].translation) {
                l.translation = editingTrack.lyrics![i].translation;
            }
        });
    }

    setPlaylists(prev => prev.map(pl => {
      return {
        ...pl,
        tracks: pl.tracks.map(t => {
          if (t.id === editingTrack.id) {
            return {
              ...t,
              coverUrl: editTrackCover || t.coverUrl,
              lyrics: parsedLyrics.length > 0 ? parsedLyrics : undefined
            };
          }
          return t;
        })
      };
    }));
    setEditingTrack(null);
  };

  const createPlaylist = () => {
    const newPl: PlaylistData = {
      id: Date.now().toString(),
      name: 'Playlist mới',
      tracks: []
    };
    setPlaylists([...playlists, newPl]);
    setActivePlaylistId(newPl.id);
  };

  const deletePlaylist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (id === 'default') return;
    setPlaylists(prev => prev.filter(p => p.id !== id));
    if (activePlaylistId === id) {
      setActivePlaylistId('default');
    }
  };

  const startEdit = (id: string, name: string) => {
    setEditingPlaylistId(id);
    setEditingName(name);
  };

  const saveEdit = () => {
    if (editingPlaylistId) {
      setPlaylists(prev => prev.map(p => p.id === editingPlaylistId ? { ...p, name: editingName.trim() || 'Untitled' } : p));
      setEditingPlaylistId(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(index);
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(null);
    if (draggedIndex === null || draggedIndex === index) {
      setDraggedIndex(null);
      return;
    }

    const currentPlayingTrack = tracks[currentTrackIndex];
    let newCurrentIndex = currentTrackIndex;

    setPlaylists(prev => prev.map(pl => {
      if (pl.id === activePlaylistId) {
        const newTracks = [...pl.tracks];
        const [draggedItem] = newTracks.splice(draggedIndex, 1);
        newTracks.splice(index, 0, draggedItem);
        
        if (currentPlayingTrack) {
           newCurrentIndex = newTracks.findIndex(t => t.id === currentPlayingTrack.id);
        }
        return { ...pl, tracks: newTracks };
      }
      return pl;
    }));
    
    setCurrentTrackIndex(newCurrentIndex);
    setDraggedIndex(null);
  };
  
  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="min-h-[100dvh] bg-[#0d0b14] text-white font-sans flex items-center justify-center p-0 lg:py-8 lg:px-4 relative overflow-hidden transition-colors duration-1000">
      {/* Dynamic Blurred Background */}
      <AnimatePresence>
        {currentTrack && (
          <motion.div
            key={currentTrack.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5 }}
            className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none filter blur-[80px] scale-110"
            style={{ backgroundImage: `url(${currentTrack.coverUrl})` }}
          />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-black/40 pointer-events-none"></div>

      {/* Background Mesh Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#4c1d95] rounded-full blur-[120px] opacity-20 pointer-events-none mix-blend-screen"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#be185d] rounded-full blur-[120px] opacity-10 pointer-events-none mix-blend-screen"></div>
      <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] bg-[#1e40af] rounded-full blur-[100px] opacity-10 pointer-events-none mix-blend-screen"></div>

      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onLoadedMetadata={handleTimeUpdate}
      />
      {currentTrack?.url && isYoutube && (
        <div style={{ display: 'none' }}>
           <ReactPlayer 
             ref={playerRef}
             url={currentTrack.url}
             playing={isPlaying}
             onEnded={handleEnded}
             onProgress={(state) => {
               setProgress(state.playedSeconds);
               setIsPlaying(true);
             }}
             onDuration={(duration) => setDuration(duration)}
             config={{ youtube: { playerVars: { origin: window.location.origin } } }}
           />
        </div>
      )}

      {/* Mobile-First Frame */}
      <div className="w-full h-full lg:max-w-md lg:max-h-[850px] bg-black/40 lg:rounded-[40px] shadow-2xl relative z-10 flex flex-col overflow-hidden lg:border border-white/10 backdrop-blur-2xl">
        
        {/* === HOME VIEW === */}
        {currentTab === 'home' && (
           <div className="flex-1 overflow-y-auto pb-32" style={{ scrollbarWidth: 'none' }}>
             {/* HEADER */}
             <div className="p-4 pt-12 lg:pt-8 flex items-center justify-between sticky top-0 bg-black/60 backdrop-blur-xl z-20">
                <div className="flex gap-3 items-center">
                   <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center overflow-hidden">
                      <User className="w-5 h-5 text-white" />
                   </div>
                   <div className="flex gap-2">
                       <button className="px-4 py-1.5 bg-purple-500 rounded-full text-sm font-semibold text-white">Tất cả</button>
                       <button className="px-4 py-1.5 bg-white/10 rounded-full text-sm font-semibold text-white hover:bg-white/20">Nhạc</button>
                       <button className="px-4 py-1.5 bg-white/10 rounded-full text-sm font-semibold text-white hover:bg-white/20">Podcasts</button>
                   </div>
                </div>
             </div>

             {/* PLAYLIST GRID */}
             <div className="px-4 grid grid-cols-2 gap-2 mb-8">
               {playlists.map(pl => (
                 <div key={pl.id} onClick={() => { setActivePlaylistId(pl.id); setCurrentTab('library'); }} className="flex items-center bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition-colors h-14">
                   <div className="w-14 h-14 bg-white/10 flex items-center justify-center flex-shrink-0">
                     <ListMusic className="w-6 h-6 text-white/50" />
                   </div>
                   <span className="px-3 text-xs font-bold line-clamp-2">{pl.name}</span>
                 </div>
               ))}
               <div className="flex items-center bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition-colors h-14">
                 <img src="https://images.unsplash.com/photo-1542204165-65bf26472b9b?auto=format&fit=crop&q=80&w=200" className="w-14 h-14 object-cover" />
                 <span className="px-3 text-xs font-bold line-clamp-2">Nhạc Việt hot</span>
               </div>
               <div className="flex items-center bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition-colors h-14">
                 <img src="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=200" className="w-14 h-14 object-cover" />
                 <span className="px-3 text-xs font-bold line-clamp-2">best ANIME soundtrack</span>
               </div>
               <div className="flex items-center bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition-colors h-14">
                 <img src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&q=80&w=200" className="w-14 h-14 object-cover" />
                 <span className="px-3 text-xs font-bold line-clamp-2">Lofi chill</span>
               </div>
               <div className="flex items-center bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition-colors h-14">
                 <img src="https://images.unsplash.com/photo-1614149162883-504ce4d13909?auto=format&fit=crop&q=80&w=200" className="w-14 h-14 object-cover" />
                 <span className="px-3 text-xs font-bold line-clamp-2">Tập trung làm việc</span>
               </div>
             </div>

             {/* SECTION: Giai điệu mới mỗi thứ Sáu */}
             <div className="mb-8">
               <h2 className="text-xl font-bold px-4 mb-4">Đây là Giai điệu mới mỗi thứ Sáu!</h2>
               <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x" style={{ scrollbarWidth: 'none' }}>
                 {PLAYLIST.map((track, i) => (
                   <div key={`new-${track.id}-${i}`} onClick={() => { setCurrentTrackIndex(i); setIsPlaying(true); }} className="snap-start w-36 flex-shrink-0 flex flex-col cursor-pointer hover:bg-white/5 p-3 rounded-xl transition-colors">
                     <img src={track.coverUrl} className="w-full aspect-square object-cover rounded-md mb-3 shadow-lg" />
                     <h3 className="font-bold text-sm mb-1 truncate">{track.title}</h3>
                     <p className="text-xs text-white/60 line-clamp-2">{track.artist}</p>
                   </div>
                 ))}
               </div>
             </div>

             {/* SECTION: Nghe lại */}
             <div className="mb-4">
               <h2 className="text-xl font-bold px-4 mb-4">Nghe lại</h2>
               <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x" style={{ scrollbarWidth: 'none' }}>
                 {PLAYLIST.slice().reverse().map((track, i) => (
                   <div key={`replay-${track.id}-${i}`} onClick={() => { setCurrentTrackIndex(PLAYLIST.length - 1 - i); setIsPlaying(true); }} className="snap-start w-28 flex-shrink-0 flex flex-col cursor-pointer text-center group">
                     <div className="relative mb-3 aspect-square rounded-full overflow-hidden shadow-lg border-2 border-transparent group-hover:border-purple-500 transition-colors">
                        <img src={track.coverUrl} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors pointer-events-none" />
                     </div>
                     <h3 className="font-bold text-xs truncate">{track.title}</h3>
                   </div>
                 ))}
               </div>
             </div>
           </div>
        )}

        {/* FULL PLAYER OVERLAY */}
        <AnimatePresence>
          {isPlayerOpen && (
            <motion.div 
               className="absolute inset-0 bg-[#0d0b14] z-50 flex flex-col overflow-y-auto"
               initial={{ y: '100%' }}
               animate={{ y: 0 }}
               exit={{ y: '100%' }}
               transition={{ type: 'spring', damping: 25, stiffness: 200 }}
               style={{ scrollbarWidth: 'none' }}
            >
              <div className="w-full min-h-full flex flex-col">
              {/* Close Button Header */}
              <div className="flex items-center justify-between p-4 sticky top-0 z-20">
                 <button onClick={() => setIsPlayerOpen(false)} className="p-2 text-white/80 hover:text-white">
                   <ChevronDown className="w-7 h-7" />
                 </button>
                 <span className="text-xs font-bold tracking-widest text-white/80 uppercase mt-1 text-shadow-sm">Đang phát</span>
                 <button className="p-2 text-white/80 hover:text-white opacity-0 pointer-events-none">
                   <ChevronDown className="w-6 h-6" />
                 </button>
              </div>

              {/* Old Left Column Content Wrapper */}
              <div className="flex flex-col flex-1 px-6 pb-6 relative">
                {/* Header (Old) */}
                <div className="flex justify-between items-center mb-8 relative z-10 hidden">
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center bg-gradient-to-tr from-purple-500 to-pink-500 rounded-xl shadow-lg -ml-1">
                <Moon className="w-4 h-4 text-white" />
              </div>
              SleepTune
            </h1>
            <div className="relative">
              <button
                onClick={() => setShowTimerMenu(!showTimerMenu)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors border ${
                  timerRemaining !== null
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                    : 'bg-white/5 text-white/60 hover:text-white border-white/10 hover:bg-white/10'
                }`}
              >
                <Clock className="w-4 h-4" />
                {timerRemaining !== null ? formatTimerRemaining(timerRemaining) : 'Hẹn giờ'}
              </button>

              {/* Timer Menu */}
              <AnimatePresence>
                {showTimerMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 top-full mt-2 w-56 bg-[#1a1528]/95 backdrop-blur-3xl border border-white/10 rounded-2xl shadow-xl z-20 overflow-hidden"
                  >
                    <div className="py-2">
                      <div className="px-4 py-2 text-[10px] font-bold text-white/40 uppercase tracking-wider">
                        Tắt hẹn giờ sau
                      </div>
                      {[0, 15, 30, 45, 60].map((mins) => (
                        <button
                          key={mins}
                          onClick={() => setTimer(mins as TimerOption)}
                          className="w-full text-left px-4 py-2 text-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          {mins === 0 ? 'Tắt hẹn giờ' : `${mins} phút`}
                        </button>
                      ))}
                    </div>
                    <div className="py-2 border-t border-white/10 px-4">
                      <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider mb-2">
                        Tùy chỉnh (Phút)
                      </div>
                      <div className="flex gap-2 mb-2">
                        <input 
                          type="number" 
                          min="1"
                          value={customTimerStr}
                          onChange={e => setCustomTimerStr(e.target.value)}
                          placeholder="Nhập phút"
                          className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-purple-500/50"
                        />
                        <button 
                          onClick={() => {
                            const val = parseInt(customTimerStr);
                            if(!isNaN(val) && val > 0) setTimer(val);
                          }}
                          className="bg-purple-500/80 hover:bg-purple-500 text-white rounded-lg px-3 text-sm font-semibold transition-colors"
                        >
                          Đặt
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {!currentTrack ? (
            <div className="flex-1 flex flex-col items-center justify-center text-white/40">
              <Moon className="w-16 h-16 mb-4 opacity-50" />
              <p>Danh sách phát trống</p>
            </div>
          ) : (
            <>
              {/* Album Art OR Lyrics */}
              <div className="relative w-full aspect-square rounded-[32px] overflow-hidden mb-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] bg-white/5 border border-white/10 group">
                <AnimatePresence mode="wait">
                  {!showLyrics ? (
                    <motion.img
                      key={`cover-${currentTrack.id}`}
                      initial={{ opacity: 0, scale: 1.05 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      src={currentTrack.coverUrl}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <motion.div
                      key={`lyrics-${currentTrack.id}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      ref={lyricContainerRef}
                      className="absolute inset-0 bg-[#0d0b14]/95 flex flex-col p-8 overflow-y-auto"
                      style={{ scrollbarWidth: 'none' }}
                    >
                      {currentTrack.lyrics && currentTrack.lyrics.length > 0 ? (
                        <div className="my-auto space-y-6">
                          {currentTrack.lyrics.map((line, idx) => {
                            const nextTime = idx === currentTrack.lyrics!.length - 1 ? (duration || progress + 5) : currentTrack.lyrics![idx + 1].time;
                            const isActive = progress >= line.time && progress < nextTime;
                            
                            return (
                              <div key={idx} className={`lyric-line text-center transition-all duration-300 font-medium ${isActive ? 'active-lyric scale-110 drop-shadow-lg' : 'opacity-40 blur-[0.3px]'}`}>
                                <p 
                                  className={`text-xl transition-all duration-300 ${isActive ? 'font-bold text-white' : 'text-white/60 text-lg'}`}
                                >
                                  {line.text}
                                </p>
                                {line.translation && (
                                  <p 
                                    className={`mt-2 text-base transition-all duration-300 ${isActive ? 'font-semibold text-purple-200' : 'text-white/40 text-sm'}`}
                                  >
                                    {line.translation}
                                  </p>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      ) : (
                        <div className="flex w-full h-full items-center justify-center text-white/40 flex-col gap-3">
                          <AlignLeft className="w-8 h-8 opacity-50" />
                          <p>Không có lời bài hát</p>
                        </div>
                      )}
                      
                      {currentTrack.lyrics && currentTrack.lyrics.length > 0 && !currentTrack.lyrics[0].translation && (
                        <button
                          onClick={handleTranslateLyrics}
                          disabled={isTranslating}
                          className="absolute top-4 right-4 p-2 bg-black/40 hover:bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl text-white/80 hover:text-white transition-all flex items-center justify-center gap-2 group/btn"
                          title="Dịch lời bài hát (AI)"
                        >
                          {isTranslating ? (
                            <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                          ) : (
                            <>
                              <Languages className="w-4 h-4 group-hover/btn:text-purple-400 transition-colors" />
                              <span className="text-[10px] font-bold uppercase tracking-wider hidden group-hover/btn:block">Dịch</span>
                            </>
                          )}
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {isPlaying && !showLyrics && (
                  <div className="absolute inset-0 bg-black/20 pointer-events-none" />
                )}

                {/* Toggle Button */}
                <button 
                  onClick={() => setShowLyrics(!showLyrics)}
                  className="absolute bottom-4 right-4 p-3 bg-black/40 hover:bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl text-white/80 hover:text-white transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2"
                >
                  {showLyrics ? (
                    <>
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Ảnh bìa</span>
                    </>
                  ) : (
                    <>
                      <AlignLeft className="w-4 h-4" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Lời bài hát</span>
                    </>
                  )}
                </button>
              </div>

              {/* Track Info */}
              <div className="mb-6 relative flex items-center justify-center">
                <div className="text-center w-full px-12">
                  <motion.h2
                    key={`title-${currentTrack.id}`}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-2xl font-bold tracking-tight mb-2 line-clamp-1"
                  >
                    {currentTrack.title}
                  </motion.h2>
                  <motion.p
                    key={`artist-${currentTrack.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="text-white/60 font-medium"
                  >
                    {currentTrack.artist}
                  </motion.p>
                </div>
                <button 
                    onClick={() => toggleLike(currentTrack)} 
                    className={`absolute right-0 p-2 transition-colors ${isLiked(currentTrack.id) ? 'text-rose-500 hover:text-rose-400' : 'text-white/40 hover:text-white'}`}
                >
                    <Heart className={`w-6 h-6 ${isLiked(currentTrack.id) ? 'fill-current' : ''}`} />
                </button>
              </div>

              {/* Progress Bar & Visualizer */}
              <div className="mb-8 mt-auto">
                <div className="group relative">
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={progress}
                      onChange={handleSeek}
                      className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-white relative z-10"
                    />
                    <div 
                      className="absolute top-0 left-0 h-1.5 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full pointer-events-none"
                      style={{ width: `${(progress / (duration || 1)) * 100}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-xs font-mono text-white/40 mt-3 mb-2">
                    <span>{formatTime(progress)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                  
                  {/* Audio Visualizer (Fake) */}
                  <div className="w-full h-8">
                    <canvas ref={canvasRef} width={400} height={32} className="w-full h-full opacity-80" />
                  </div>
                </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-8">
                <button
                  onClick={handlePrev}
                  className="p-2 text-white/40 hover:text-white transition-colors"
                >
                  <SkipBack className="w-6 h-6 fill-current" />
                </button>
                <button
                  onClick={togglePlay}
                  className="w-16 h-16 rounded-full bg-white text-black hover:scale-105 flex items-center justify-center shadow-xl transition-transform active:scale-95"
                >
                  {isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-1.5" />
                  )}
                </button>
                <button
                  onClick={handleNext}
                  className="p-2 text-white/40 hover:text-white transition-colors"
                >
                  <SkipForward className="w-6 h-6 fill-current" />
                </button>
              </div>
            </>
          )}
        </div>
        </div>
        </motion.div>
        )}
        </AnimatePresence>

        {/* === SEARCH VIEW === */}
        {currentTab === 'search' && (
           <div className="flex-1 bg-transparent overflow-y-auto pb-32" style={{ scrollbarWidth: 'none' }}>
              <div className="sticky top-0 bg-black/60 backdrop-blur-xl px-4 py-4 pt-12 lg:pt-8 z-20">
                 <form onSubmit={handleSearchExternal} className="flex flex-col gap-3">
                   <div className="flex items-center gap-4 bg-white/10 p-3 rounded-xl border border-white/5">
                     <button type="button" onClick={() => setCurrentTab('home')} className="text-white hover:text-white/80 transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                     </button>
                     <input 
                        type="text" 
                        placeholder="Bạn muốn nghe gì?" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-transparent text-white text-base font-medium outline-none placeholder-white/50"
                        autoFocus
                     />
                     {searchQuery && (
                        <button type="button" onClick={() => { setSearchQuery(""); setExternalResults([]); }} className="text-white/50 hover:text-white">
                           <X className="w-5 h-5" />
                        </button>
                     )}
                   </div>
                 </form>
              </div>

              <div className="px-4 mt-4">
                 <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold">{searchQuery ? 'Kết quả từ App' : 'Gần đây'}</h2>
                    {searchQuery && !isSearchingExternal && externalResults.length === 0 && (
                      <button 
                        onClick={handleSearchExternal}
                        className="text-xs bg-purple-500/20 text-purple-300 px-3 py-1.5 rounded-full hover:bg-purple-500/40 transition-colors"
                      >
                         Tìm trên YouTube
                      </button>
                    )}
                 </div>
                 
                 <div className="flex flex-col gap-1 mb-8">
                    {(() => {
                       const allTracksInApp = [...PLAYLIST];
                       playlists.forEach(pl => {
                          pl.tracks.forEach(pt => {
                             if (!allTracksInApp.find(t => t.id === pt.id)) {
                                allTracksInApp.push(pt);
                             }
                          });
                       });

                       const searchResults = searchQuery 
                          ? allTracksInApp.filter(t => 
                             t.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             (t.artist && t.artist.toLowerCase().includes(searchQuery.toLowerCase()))
                            )
                          : allTracksInApp.slice(0, 5); // show a few by default

                       if (searchResults.length === 0 && !searchQuery) {
                           return null;
                       }
                       if (searchResults.length === 0 && searchQuery) {
                         return (
                           <div className="text-white/40 text-sm py-4">
                              Không tìm thấy bài hát nào trong App
                           </div>
                         );
                       }

                       return searchResults.map((track, i) => (
                          <div key={`search-app-${track.id}-${i}`} className="flex items-center gap-3 py-2 cursor-pointer group hover:bg-white/5 rounded-lg px-2 -mx-2 transition-colors" onClick={() => {
                             const idxInCurrent = tracks.findIndex(t => t.id === track.id);
                             if(idxInCurrent !== -1) {
                                setCurrentTrackIndex(idxInCurrent);
                             } else {
                                const idxInPlaylist = PLAYLIST.findIndex(t => t.id === track.id);
                                if (idxInPlaylist !== -1) {
                                   setActivePlaylistId("default");
                                   setCurrentTrackIndex(idxInPlaylist);
                                } else {
                                   // it's in another playlist, just override current active playlist for now 
                                   // Or better, just play it by pretending it's in a temporary playlist
                                   // But let's just push it to current if not there, or find the right playlist
                                   const pl = playlists.find(p => p.tracks.some(t => t.id === track.id));
                                   if (pl) {
                                       setActivePlaylistId(pl.id);
                                       const tmpIdx = pl.tracks.findIndex(t => t.id === track.id);
                                       setCurrentTrackIndex(tmpIdx);
                                   }
                                }
                             }
                             setIsPlaying(true);
                          }}>
                             <img src={track.coverUrl} className="w-12 h-12 rounded object-cover flex-shrink-0 bg-white/10" />
                             <div className="flex-1 min-w-0">
                                <div className="text-[15px] font-medium text-white truncate">{track.title}</div>
                                <div className="text-[13px] text-white/50 truncate mt-0.5">{track.artist || "Danh sách phát"}</div>
                             </div>
                             <button 
                                onClick={(e) => { e.stopPropagation(); }} 
                                className="p-2 text-white/40 hover:text-white transition-colors"
                             >
                                <PlusCircle className="w-5 h-5" />
                             </button>
                             <button 
                                onClick={(e) => { e.stopPropagation(); removeTrack(e, track.id); }} 
                                className="p-2 text-white/40 hover:text-white transition-colors mr-[-8px]"
                             >
                                <X className="w-5 h-5" />
                             </button>
                          </div>
                       ));
                    })()}
                 </div>

                 {/* YouTube Results Section */}
                 {isSearchingExternal && (
                   <div className="flex flex-col items-center py-10 gap-3">
                      <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
                      <span className="text-sm text-white/60">Đang tìm kiếm trên YouTube...</span>
                   </div>
                 )}

                 {!isSearchingExternal && externalResults.length > 0 && (
                   <div className="mt-8 mb-8 relative">
                     <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                       Kết quả từ YouTube
                       <span className="bg-red-600 text-white text-[10px] uppercase font-bold px-1.5 py-0.5 rounded">YT</span>
                     </h2>
                     <div className="flex flex-col gap-1">
                       {externalResults.map((track, i) => (
                          <div key={`search-ext-${track.id}-${i}`} className="flex items-center gap-3 py-2 cursor-pointer group hover:bg-white/5 rounded-lg px-2 -mx-2 transition-colors" onClick={() => {
                             setTargetPlaylistIdForDownload(activePlaylistId);
                             setDownloadingYoutubeTrack({ track, progressing: false });
                          }}>
                             <div className="relative">
                               <img src={track.coverUrl} className="w-16 h-12 rounded object-cover flex-shrink-0 bg-white/10 aspect-video" />
                               <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded">
                                 <FolderPlus className="w-5 h-5 text-white" />
                               </div>
                               {downloadingYoutubeTrack?.track.id === track.id && (
                                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center rounded">
                                     <Loader2 className="w-5 h-5 animate-spin text-white" />
                                  </div>
                               )}
                             </div>
                             <div className="flex-1 min-w-0">
                                <div className="text-[15px] font-medium text-white truncate line-clamp-2 leading-tight">{track.title}</div>
                                <div className="text-[12px] text-white/50 mt-1">{track.artist}</div>
                             </div>
                             {(targetPlaylistIdForDownload === activePlaylistId && downloadingYoutubeTrack?.track.id === track.id) ? (
                                 <span className="text-xs text-purple-400 font-medium">Đang tải...</span>
                             ) : (
                                 <button 
                                   onClick={(e) => { 
                                     e.stopPropagation(); 
                                     setTargetPlaylistIdForDownload(activePlaylistId);
                                     setDownloadingYoutubeTrack({ track, progressing: false }); 
                                   }} 
                                   className="p-2 text-white/40 hover:text-white transition-colors mr-[-8px]"
                                   title="Lưu bài hát"
                                 >
                                   <PlusCircle className="w-5 h-5" />
                                 </button>
                             )}
                          </div>
                       ))}
                     </div>
                   </div>
                 )}
              </div>
           </div>
        )}

        {/* === LIBRARY VIEW === */}
        {currentTab === 'library' && (
        <div className="flex-1 bg-transparent p-6 lg:p-8 flex flex-col overflow-hidden pb-32">
          <div className="flex flex-col gap-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white/10 rounded-xl border border-white/5">
                  <ListMusic className="w-5 h-5 text-purple-400" />
                </div>
                <h3 className="text-xl font-bold tracking-tight">Danh sách phát</h3>
              </div>
              <div className="flex gap-2">
                <button onClick={createPlaylist} className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors" title="Tạo playlist mới">
                  <FolderPlus className="w-4 h-4 text-white/80" />
                </button>
                <button onClick={() => fileInputRef.current?.click()} className="p-2 bg-purple-500/20 hover:bg-purple-500/40 border border-purple-500/30 rounded-xl transition-colors" title="Thêm nhạc vào playlist">
                  <Plus className="w-4 h-4 text-purple-300" />
                </button>
                <input type="file" ref={fileInputRef} accept="audio/*" className="hidden" onChange={handleFileUpload} />
              </div>
            </div>
            
            {/* Playlist Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
              {playlists.map(pl => (
                <div 
                  key={pl.id} 
                  className={`flex items-center gap-2 group px-4 py-2 rounded-2xl border transition-all ${
                    activePlaylistId === pl.id 
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' 
                    : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {editingPlaylistId === pl.id ? (
                    <input 
                      autoFocus
                      value={editingName} 
                      onChange={e => setEditingName(e.target.value)}
                      onBlur={saveEdit}
                      onKeyDown={e => e.key === 'Enter' && saveEdit()}
                      className="bg-transparent text-sm font-medium outline-none w-24 text-white"
                    />
                  ) : (
                    <>
                      <span 
                        onClick={() => setActivePlaylistId(pl.id)} 
                        onDoubleClick={() => pl.id !== 'default' && pl.id !== 'favorites' && startEdit(pl.id, pl.name)}
                        className="text-sm font-medium whitespace-nowrap cursor-pointer select-none"
                      >
                        {pl.name}
                      </span>
                      {pl.id !== 'default' && pl.id !== 'favorites' && (
                        <div className="flex items-center gap-1 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => startEdit(pl.id, pl.name)}>
                            <Edit2 className="w-3 h-3 text-white/50 hover:text-white" />
                          </button>
                          <button onClick={(e) => deletePlaylist(pl.id, e)}>
                            <Trash2 className="w-3.5 h-3.5 text-red-400 hover:text-red-300" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 overflow-y-auto flex-1 pr-2" style={{ scrollbarWidth: 'none' }}>
            {tracks.length === 0 && (
               <div className="text-center py-10 text-white/40 text-sm">
                  Playlist chưa có bài nhạc nào. Hãy thêm nhạc từ thiết bị của bạn.
               </div>
            )}
            {tracks.map((track, index) => {
              const isActive = index === currentTrackIndex && currentTrack?.id === track.id;
              return (
                <div
                  key={`${track.id}-${index}`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, index)}
                  onDragEnd={handleDragEnd}
                  className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all border group ${
                    draggedIndex === index ? 'opacity-40 border-dashed border-white/40' : 
                    dragOverIndex === index && draggedIndex !== index ? 'border-t-2 border-t-purple-500 bg-white/5' :
                    isActive && draggedIndex !== index ? 'bg-white/10 border-white/20 shadow-lg' :
                    'border-transparent hover:bg-white/5 hover:border-white/10 text-white/80'
                  }`}
                >
                  <div className="cursor-grab active:cursor-grabbing text-white/20 hover:text-white/60 -ml-1">
                    <GripVertical className="w-5 h-5" />
                  </div>
                  
                  <div 
                    className="flex-1 flex items-center gap-4 cursor-pointer"
                    onClick={() => {
                      setCurrentTrackIndex(index);
                      setIsPlaying(true);
                    }}
                  >
                    <div className="relative w-14 h-14 rounded-xl border border-white/10 overflow-hidden shrink-0 shadow-md">
                      <img src={track.coverUrl} alt={track.title} className="w-full h-full object-cover" />
                      {isActive && isPlaying && (
                        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex flex-col items-center justify-center gap-0.5">
                          <div className="w-4 h-4 flex items-end justify-center gap-0.5">
                            <motion.div animate={{ height: ["20%", "80%", "40%"] }} transition={{ duration: 0.8, repeat: Infinity }} className="w-1 bg-white rounded-sm" />
                            <motion.div animate={{ height: ["40%", "100%", "20%"] }} transition={{ duration: 0.7, repeat: Infinity }} className="w-1 bg-white rounded-sm" />
                            <motion.div animate={{ height: ["60%", "40%", "80%"] }} transition={{ duration: 0.9, repeat: Infinity }} className="w-1 bg-white rounded-sm" />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 text-left">
                      <h4 className={`text-[15px] font-bold line-clamp-1 ${isActive ? 'text-white' : 'text-white/90'}`}>
                        {track.title}
                      </h4>
                      <p className="text-xs text-white/50 mt-1">{track.artist}</p>
                    </div>
                  </div>
                  
                  {isActive && (
                    <div className="text-[10px] font-bold text-purple-400 uppercase tracking-wider px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 mr-2 pointer-events-none hidden sm:block">
                      Đang phát
                    </div>
                  )}
                  
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(track);
                      }}
                      className={`p-2 border border-transparent rounded-lg transition-all ${isLiked(track.id) ? 'opacity-100 text-rose-500 hover:bg-rose-500/10 hover:border-rose-500/20' : 'text-white/40 hover:text-white hover:border-white/10 hover:bg-white/10'}`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked(track.id) ? 'fill-current' : ''}`} />
                    </button>
                    <button 
                      onClick={(e) => openTrackEditor(e, track)}
                      className="p-2 border border-transparent text-white/40 hover:text-white hover:border-white/10 hover:bg-white/10 rounded-lg transition-all"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {/* Allow removing tracks */}
                    <button 
                      onClick={(e) => removeTrack(e, track.id)}
                      className="p-2 border border-transparent text-white/40 hover:text-red-400 hover:border-red-400/20 hover:bg-red-400/10 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}

      {/* Editor Modal */}
      <AnimatePresence>
        {editingTrack && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
            onClick={() => setEditingTrack(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#120f1c] border border-white/10 rounded-3xl p-6 w-full max-w-lg shadow-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-6">Chỉnh sửa bài hát</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-white/60 mb-1">Ảnh bìa (URL hoặc Tải lên)</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={editTrackCover}
                      onChange={e => setEditTrackCover(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-purple-500 min-w-0"
                    />
                    <label className="bg-white/10 hover:bg-white/20 text-white rounded-xl px-4 py-2.5 cursor-pointer flex items-center justify-center border border-white/10 transition-colors shrink-0">
                      <ImageIcon className="w-5 h-5 mr-2" />
                      <span>Tải lên</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const url = URL.createObjectURL(file);
                            setEditTrackCover(url);
                          }
                        }} 
                      />
                    </label>
                  </div>
                  {editTrackCover && (
                    <div className="mt-2 text-center">
                      <img src={editTrackCover} alt="Preview" className="w-16 h-16 rounded-lg object-cover inline-block border border-white/10" />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-white/60 mb-1">Lời bài hát</label>
                  <textarea 
                    value={editTrackLyrics}
                    onChange={e => setEditTrackLyrics(e.target.value)}
                    placeholder="[00:15.00] Dòng lời bài hát 1&#10;Dòng lời bài hát 2 (sẽ tự chia khoảng thời gian)..."
                    className="w-full h-40 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500 font-mono text-sm resize-none"
                  ></textarea>
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <button 
                  onClick={() => setEditingTrack(null)}
                  className="flex-1 py-3 px-4 rounded-xl font-semibold text-white/70 bg-white/5 hover:bg-white/10 hover:text-white transition-colors"
                >
                  Hủy
                </button>
                <button 
                  onClick={saveEditedTrack}
                  className="flex-1 py-3 px-4 rounded-xl font-semibold text-white bg-purple-500 hover:bg-purple-400 transition-colors"
                >
                  Lưu
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MINI PLAYER (Sticky at bottom, above nav) */}
      {!isPlayerOpen && currentTrack && (
        <div 
           className="absolute bottom-[66px] left-2 right-2 bg-[#2a1736] hover:bg-[#3d244c] cursor-pointer rounded-lg p-2 flex items-center gap-3 shadow-2xl transition-colors border border-white/5 z-40"
           onClick={() => setIsPlayerOpen(true)}
        >
           <img src={currentTrack.coverUrl} className="w-12 h-12 rounded bg-white/10 object-cover shrink-0 shadow-lg" />
           <div className="flex-1 min-w-0 pr-2">
              <div className="text-sm font-semibold truncate leading-tight text-white mb-0.5">{currentTrack.title}</div>
              <div className="text-xs text-white/60 truncate flex items-center gap-1">
                 <Moon className="w-3 h-3 text-purple-400" />
                 {currentTrack.artist}
              </div>
           </div>
           <button 
              onClick={(e) => { e.stopPropagation(); toggleLike(currentTrack); }}
              className={`p-2 transition-colors ${isLiked(currentTrack.id) ? 'text-rose-500' : 'text-white/60 hover:text-white'}`}
           >
              <Heart className={`w-5 h-5 ${isLiked(currentTrack.id) ? 'fill-current' : ''}`} />
           </button>
           <button 
              onClick={(e) => { e.stopPropagation(); togglePlay(); }}
              className="p-2 mr-1 text-white hover:text-white transition-colors"
           >
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
           </button>
           
           {/* Mini Progress */}
           <div className="absolute bottom-0 left-2 right-2 h-[2px] bg-white/10 rounded-full overflow-hidden">
             <div 
               className="h-full bg-white transition-all duration-300" 
               style={{ width: `${(progress / (duration || 1)) * 100}%` }}
             />
           </div>
        </div>
      )}

      {/* BOTTOM NAV BAR */}
      <div className="absolute bottom-0 left-0 right-0 h-[64px] bg-gradient-to-t from-black via-black/95 to-black/80 flex items-center justify-around z-50">
         <button 
            onClick={() => setCurrentTab('home')}
            className={`flex flex-col items-center gap-1 w-16 transition-colors ${currentTab === 'home' ? 'text-white' : 'text-white/50 hover:text-white'}`}
         >
            <Home className={`w-6 h-6 ${currentTab === 'home' ? 'fill-current' : ''}`} />
            <span className="text-[10px] uppercase font-bold tracking-wider">Trang chủ</span>
         </button>
         <button 
            onClick={() => setCurrentTab('search')}
            className={`flex flex-col items-center gap-1 w-16 transition-colors ${currentTab === 'search' ? 'text-white' : 'text-white/50 hover:text-white'}`}
         >
            <Search className={`w-6 h-6 ${currentTab === 'search' ? 'fill-current' : ''}`} />
            <span className="text-[10px] uppercase font-bold tracking-wider">Tìm kiếm</span>
         </button>
         <button 
            onClick={() => setCurrentTab('library')}
            className={`flex flex-col items-center gap-1 w-16 transition-colors ${currentTab === 'library' ? 'text-white' : 'text-white/50 hover:text-white'}`}
         >
            <LibraryIcon className={`w-6 h-6 ${currentTab === 'library' ? 'fill-current' : ''}`} />
            <span className="text-[10px] uppercase font-bold tracking-wider">Thư viện</span>
         </button>
      </div>

      {/* YouTube Download Modal */}
      {downloadingYoutubeTrack && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#1a1a1a] rounded-2xl p-6 w-full max-w-sm border border-white/10">
            <h3 className="text-xl font-bold mb-4">Lưu bài hát</h3>
            <p className="text-sm text-white/70 mb-4 line-clamp-2">Bạn muốn lưu "{downloadingYoutubeTrack.track.title}" vào thư viện nào?</p>
            
            {!downloadingYoutubeTrack.progressing ? (
              <>
                <select 
                  value={targetPlaylistIdForDownload} 
                  onChange={(e) => setTargetPlaylistIdForDownload(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3 mb-6 outline-none focus:border-purple-500 transition-colors"
                >
                  {playlists.map(pl => (
                    <option key={pl.id} value={pl.id} className="bg-[#1a1a1a] text-white py-2">{pl.name}</option>
                  ))}
                </select>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setDownloadingYoutubeTrack(null)} className="px-4 py-2 text-white/70 hover:text-white font-medium">Hủy</button>
                  <button 
                    onClick={handleDownloadYoutubeTrack}
                    className="bg-purple-500 hover:bg-purple-600 px-4 py-2 rounded-xl text-white font-medium"
                  >Tải & Lưu</button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-6">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400 mb-4" />
                <p className="font-bold">Đang tải nhạc...</p>
                <p className="text-xs text-white/50 mt-2 text-center text-balance">Quá trình này có thể mất vài phút. Vui lòng không đóng ứng dụng.</p>
              </div>
            )}
          </div>
        </div>
      )}
     </div>
    </div>
  );
}

