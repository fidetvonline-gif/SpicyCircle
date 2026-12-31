import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchPremium, joinOnlineRoom, leaveRoom, pollRoom, pushRoomState } from '../lib/api';
import { GameState, Player, GameMode, IntimacyLevel, Category } from '../types/game';
import { generatePrompt } from '../lib/promptGenerator';
import { sounds } from '../lib/sounds';
import { Users, User, Flame, Heart, Sparkles, LogOut, Copy, Check, Play, RotateCcw, Camera, X, Settings, Volume2, VolumeX, HelpCircle, History, PenTool, ChevronRight, ChevronLeft, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { cn } from '../lib/utils';
import HelpModal from './HelpModal';
import HistoryModal from './HistoryModal';
import SettingsModal from './SettingsModal';
import SpicyPassModal from './SpicyPassModal';
import { IntimacyLevel as IntimateId } from '../types/game';

interface GameRoomProps {
  roomId: string;
  roomCode: string;
  isLocal: boolean;
  localSettings?: {
    mode: GameMode;
    intimacyLevel: IntimacyLevel;
    categories: Category[];
    hostName?: string;
    hostAvatar?: string;
  };
  playerId: string;
  playerName: string;
  playerAvatar?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExit: () => void;
}

export default function GameRoom({ roomId, roomCode, isLocal, localSettings, playerId, playerName, playerAvatar = '🔥', soundEnabled, onToggleSound, onExit }: GameRoomProps) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [copying, setCopying] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [generatingPrompt, setGeneratingPrompt] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [responseInput, setResponseInput] = useState('');
  const [responseImage, setResponseImage] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [customPromptMode, setCustomPromptMode] = useState(false);
  const [customPromptText, setCustomPromptText] = useState('');
  const [customPromptType, setCustomPromptType] = useState<'truth' | 'dare'>('truth');
  const [isTyping, setIsTyping] = useState(false);
  const [activeLocalPlayerId, setActiveLocalPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDareConfirmation, setShowDareConfirmation] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  useEffect(() => { void fetchPremium().then(setIsPremium); }, []);
  const [showSpicyPass, setShowSpicyPass] = useState(false);
  const gameStateRef = useRef<GameState | null>(null);
  const versionRef = useRef(0);
  const typingRef = useRef(false);
  const playSoundRef = useRef<(sound: keyof typeof sounds) => void>(() => {});
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  // Stable refs so the room-init effect never re-runs on re-renders.
  const onExitRef = useRef(onExit); onExitRef.current = onExit;
  const initRef = useRef({ localSettings, playerName, playerAvatar });

  useEffect(() => {
    const typing = responseInput.length > 0;
    typingRef.current = typing;
    setIsTyping(typing);
  }, [responseInput]);

  const [remoteTyping, setRemoteTyping] = useState<{ [id: string]: boolean }>({});


  useEffect(() => {
    setResponseInput('');
    setResponseImage(null);
    setShowDareConfirmation(false);
    if (isLocal && gameState?.currentPlayerId) {
      setActiveLocalPlayerId(gameState.currentPlayerId);
    }
  }, [gameState?.currentPrompt?.id, isLocal, gameState?.currentPlayerId]);

  useEffect(() => {
    gameStateRef.current = gameState;
    if (gameState) {
      localStorage.setItem(`spicy_gameState_${roomId}`, JSON.stringify(gameState));
    }
  }, [gameState, roomId]);

  useEffect(() => {
    let ignore = false;

    if (isLocal) {
      let savedState: GameState | null = null;
      try { savedState = JSON.parse(localStorage.getItem(`spicy_gameState_${roomId}`) || 'null'); } catch { savedState = null; }
      if (savedState && Array.isArray(savedState.players)) {
        setGameState(savedState);
        setActiveLocalPlayerId(savedState.currentPlayerId || savedState.players[0]?.id || null);
      } else {
        setGameState({
          roomId,
          roomCode,
          isLocal: true,
          mode: initRef.current.localSettings?.mode || 'group',
          intimacyLevel: initRef.current.localSettings?.intimacyLevel || 1,
          categories: initRef.current.localSettings?.categories || ['funny', 'embarrassing'],
          players: [{
            id: 'local-host', name: initRef.current.localSettings?.hostName || initRef.current.playerName,
            displayName: initRef.current.localSettings?.hostName || initRef.current.playerName, isHost: true,
            joinedAt: new Date().toISOString(), avatar: initRef.current.localSettings?.hostAvatar || initRef.current.playerAvatar, online: true,
          }],
          status: 'waiting',
          currentPlayerId: null,
          targetPlayerId: null,
          currentPrompt: null,
          responses: {}, reactions: {}, history: [],
          turnIndex: 0,
        });
        setActiveLocalPlayerId('local-host');
      }
      setLoading(false);
      return;
    }

    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const applySnapshot = (snap: { state: GameState; version: number; typing: Record<string, boolean> }) => {
      if (ignore) return;
      if (snap.version > versionRef.current) {
        const oldResponses = gameStateRef.current?.responses || {};
        const newResponses = snap.state.responses || {};
        if (gameStateRef.current && (snap.state.currentPrompt?.id !== gameStateRef.current?.currentPrompt?.id
          || Object.keys(newResponses).length > Object.keys(oldResponses).length)) {
          playSoundRef.current('notification');
        }
        versionRef.current = snap.version;
        setGameState(snap.state);
      }
      setRemoteTyping(snap.typing || {});
    };

    const initRoom = async () => {
      try {
        const snap = roomCode && roomCode !== 'LOCAL'
          ? await joinOnlineRoom(roomCode, initRef.current.playerName, initRef.current.playerAvatar)
          : await pollRoom(roomId, false, initRef.current.playerName, initRef.current.playerAvatar);
        if (ignore) return;
        versionRef.current = 0;
        applySnapshot(snap);
        setLoading(false);
        pollTimer = setInterval(async () => {
          try {
            applySnapshot(await pollRoom(roomId, typingRef.current, initRef.current.playerName, initRef.current.playerAvatar));
          } catch (err: any) {
            if (err?.status === 410) {
              // Host exited or the room timed out: closed for good.
              if (pollTimer) clearInterval(pollTimer);
              setError(err?.message || 'This room is closed. Returning to lobby...');
              setTimeout(() => onExitRef.current(), 3000);
            }
            /* other errors: keep playing; next poll retries */
          }
        }, 2000);
      } catch (err: any) {
        if (ignore) return;
        console.error('Room initialization error:', err);
        setError(err?.message || 'Could not join this room. Returning to lobby...');
        setLoading(false);
        setTimeout(() => onExitRef.current(), 3000);
      }
    };

    initRoom();

    return () => {
      ignore = true;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [roomId, roomCode, playerId, isLocal]);

  const exitedRef = useRef(false);
  const handleExit = () => setShowExitConfirm(true);
  const confirmExit = () => {
    if (!isLocal && !exitedRef.current) {
      exitedRef.current = true;
      // Only this deliberate Exit action leaves the room; host exit closes
      // it permanently server-side. Refresh/reload deliberately does not
      // call leaveRoom, so the persisted room/session can be restored.
      void leaveRoom(roomId);
    }
    onExit();
  };

  const updateGameState = async (newState: GameState) => {
    setGameState(newState);
    if (isLocal) return;
    try {
      const { version } = await pushRoomState(roomId, newState, versionRef.current);
      versionRef.current = version;
    } catch (err: any) {
      if (err?.status === 409 && err.data?.state) {
        versionRef.current = err.data.version;
        setGameState(err.data.state);
      } else {
        console.error('Room sync error:', err);
        setError(err?.status === 413 ? 'That photo is too large to share. Try a smaller one.' : 'Could not sync with the room. Check your connection and try again.');
        setTimeout(() => setError(null), 4000);
      }
    }
  };

  const playSound = (sound: keyof typeof sounds) => {
    if (soundEnabled) {
      sounds[sound]();
    }
  };
  playSoundRef.current = playSound;

  const handleUpdateIntimacy = async (level: IntimateId) => {
    if (!gameState) return;
    const isHost = gameState.players.find(p => p.id === effectivePlayerId)?.isHost;
    if (!isHost) return;

    const newState = { ...gameState, intimacyLevel: level as any };
    updateGameState(newState);
    
  };

  const handleUpdateCategories = async (cats: Category[]) => {
    if (!gameState) return;
    const isHost = gameState.players.find(p => p.id === effectivePlayerId)?.isHost;
    if (!isHost) return;

    const newState = { ...gameState, categories: cats };
    updateGameState(newState);
    
  };

  const handleUpdateRoomSettings = (level: IntimateId, cats: Category[]) => {
    if (!gameState) return;
    const isHost = gameState.players.find(p => p.id === effectivePlayerId)?.isHost;
    if (!isHost && !isLocal) return;
    updateGameState({ ...gameState, intimacyLevel: level as any, categories: cats });
  };

  const switchLocalPlayer = (id: string) => {
    setActiveLocalPlayerId(id);
    setResponseInput('');
    setResponseImage(null);
  };

  const setTarget = (id: string) => {
    if (!gameState || !isAsker || gameState.mode !== 'one-on-one' || id === effectivePlayerId || gameState.currentPrompt) return;
    updateGameState({ ...gameState, targetPlayerId: id });
    playSound('click');
  };

  const addLocalPlayer = () => {
    if (!newPlayerName.trim() || !gameState) return;
    if (gameState.players.length >= 20) { setError('Local Party supports up to 20 players.'); return; }
    if (gameState.players.some(p => p.name.trim().toLowerCase() === newPlayerName.trim().toLowerCase())) {
      setError('That name is already in the circle. Add a nickname to tell players apart.'); return;
    }
    setError(null);
    const newPlayer: Player = {
      id: Math.random().toString(36).substr(2, 9),
      name: newPlayerName.trim(),
      displayName: newPlayerName.trim(),
      isHost: gameState.players.length === 0,
      joinedAt: new Date().toISOString(), avatar: ['😏','❤️','😂','😳','👑','🌶️','✨','🔥'][gameState.players.length % 8], online: true,
    };
    updateGameState({
      ...gameState,
      players: [...gameState.players, newPlayer]
    });
    setNewPlayerName('');
  };

  const removeLocalPlayer = (id: string) => {
    if (!gameState) return;
    const target = gameState.players.find(p => p.id === id);
    if (!target || target.isHost) { setError('The host cannot be removed.'); return; }
    if (gameState.players.length <= 2) { setError('Keep at least 2 players in the circle.'); return; }
    if (id === gameState.currentPlayerId || id === gameState.targetPlayerId) {
      setError('That player is in the current turn — finish the turn first.'); return;
    }
    setError(null);
    updateGameState({ ...gameState, players: gameState.players.filter(p => p.id !== id) });
    if (activeLocalPlayerId === id) setActiveLocalPlayerId(gameState.players.find(p => p.id !== id)?.id || null);
  };

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopying(true);
      setTimeout(() => setCopying(false), 2000);
    } catch {
      setError(`Room code: ${roomCode} — copy it manually to share.`);
      setTimeout(() => setError(null), 4000);
    }
  };
  const shareRoom = async () => {
    const text = `Join my SpicyCircle room with code ${roomCode}`;
    try {
      const url = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
      if (navigator.share) await navigator.share({ title: 'SpicyCircle', text, url });
      else { await navigator.clipboard.writeText(url); setCopying(true); setTimeout(() => setCopying(false), 2000); }
    } catch { /* user cancelled share sheet */ }
  };

  const startGame = () => {
    if (!gameState || gameState.players.length < 2) return;
    if (gameState.mode === 'one-on-one' && gameState.players.length !== 2) { setError('1-on-1 needs exactly two players.'); return; }
    playSound('start');
    if (gameState.mode === 'group') {
      // Consistent with later rounds: spin picks the asker every round.
      updateGameState({ ...gameState, status: 'playing', currentPlayerId: null, targetPlayerId: null, currentPrompt: null, turnIndex: 0 });
    } else {
      updateGameState({ ...gameState, status: 'playing', currentPlayerId: gameState.players[0].id, targetPlayerId: gameState.players[1].id, turnIndex: 0 });
    }
  };

  const spin = () => {
    if (!gameState || isSpinning || gameState.players.length < 2) return;
    if (!isLocal && !gameState.players.find(p => p.id === playerId)?.isHost) return;
    setIsSpinning(true);
    playSound('spin');
    
    const duration = 2000;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      if (elapsed < duration) {
        const randomIndex = Math.floor(Math.random() * gameState.players.length);
        setSelectedPlayer(gameState.players[randomIndex]);
        requestAnimationFrame(animate);
      } else {
        const finalIndex = Math.floor(Math.random() * gameState.players.length);
        const winner = gameState.players[finalIndex];
        const targetIndex = (finalIndex + 1) % gameState.players.length;
        const target = gameState.players[targetIndex];
        setSelectedPlayer(winner);
        setIsSpinning(false);
        updateGameState({ 
          ...gameState, 
          currentPlayerId: winner.id, 
          targetPlayerId: target.id,
          currentPrompt: null 
        });
      }
    };
    
    animate();
  };

  const handleNextTurn = () => {
    const currentGameState = gameStateRef.current;
    if (!currentGameState) return;
    setResponseInput('');
    setResponseImage(null);
    setCustomPromptMode(false);
    setCustomPromptText('');
    
    const currentIndex = currentGameState.players.findIndex(p => p.id === currentGameState.currentPlayerId);
    const nextIndex = (currentIndex + 1) % currentGameState.players.length;
    const nextPlayer = currentGameState.players[nextIndex];
    const nextTargetIndex = (nextIndex + 1) % currentGameState.players.length;
    const nextTarget = currentGameState.players[nextTargetIndex];

    // Save to history if there was a prompt and responses
    const newHistory = [...(currentGameState.history || [])];
    if (currentGameState.currentPrompt && Object.keys(currentGameState.responses || {}).length > 0) {
      newHistory.unshift({
        prompt: currentGameState.currentPrompt,
        responses: currentGameState.responses || {},
        reactions: currentGameState.reactions || {}
      });
      // Keep only last 20 rounds
      if (newHistory.length > 20) newHistory.pop();
    }

    if (currentGameState.mode === 'one-on-one') {
      updateGameState({
        ...currentGameState,
        currentPlayerId: nextPlayer.id,
        targetPlayerId: nextTarget.id,
        currentPrompt: null,
        responses: {},
        reactions: {},
        history: newHistory,
        turnIndex: currentGameState.turnIndex + 1
      });
    } else {
      // In group mode, we spin for the next asker
      updateGameState({
        ...currentGameState,
        currentPlayerId: null,
        targetPlayerId: null,
        currentPrompt: null,
        responses: {},
        reactions: {},
        history: newHistory,
        turnIndex: currentGameState.turnIndex + 1
      });
    }
  };

  const handleSelectType = async (type: 'truth' | 'dare') => {
    if (!gameState || generatingPrompt || !isAsker) return;
    setGeneratingPrompt(true);
    setResponseInput('');
    setResponseImage(null);
    playSound('click');
    try {
      const excludeTexts = (gameState.history || []).map(h => h.prompt.text);
      const prompt = await generatePrompt(
        gameState.mode,
        gameState.intimacyLevel,
        gameState.categories,
        type,
        excludeTexts
      );
      
      const newState = { ...gameState, currentPrompt: prompt, responses: {} };
      updateGameState(newState);

      // Local mode auto-switch to first answerer
      if (isLocal) {
        const answerers = gameState.mode === 'one-on-one' 
          ? gameState.players.filter(p => p.id === gameState.targetPlayerId)
          : gameState.players.filter(p => p.id !== gameState.currentPlayerId);
        
        if (answerers.length > 0) {
          setActiveLocalPlayerId(answerers[0].id);
        }
      }
    } catch (error) {
      console.error('Error generating prompt:', error);
    } finally {
      setGeneratingPrompt(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      setResponseImage(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); setError('That image could not be read. Try another photo.'); };
    img.src = url;
  };

  const submitResponse = () => {
    const currentGameState = gameStateRef.current;
    if (!currentGameState || (!responseInput.trim() && !responseImage) || !isAnswerer) return;

    if (currentGameState.currentPrompt?.type === 'dare' && !showDareConfirmation) {
      setShowDareConfirmation(true);
      playSound('click');
      return;
    }

    setShowDareConfirmation(false);
    playSound('complete');
    
    const currentResponderId = isLocal ? activeLocalPlayerId! : playerId;
    const newResponses = { 
      ...(currentGameState.responses || {}), 
      [currentResponderId]: { 
        text: responseInput.trim() || (currentGameState.currentPrompt?.type === 'dare' ? 'Completed!' : null),
        image: responseImage
      } 
    };

    updateGameState({ 
      ...currentGameState, 
      responses: newResponses,
      reactions: currentGameState.reactions || {}
    });

    // Local mode auto-switch to next answerer or back to asker
    if (isLocal) {
      const allAnswerers = currentGameState.mode === 'one-on-one' 
        ? currentGameState.players.filter(p => p.id === currentGameState.targetPlayerId)
        : currentGameState.players.filter(p => p.id !== currentGameState.currentPlayerId);
      
      const remaining = allAnswerers.filter(p => !newResponses[p.id]);
      if (remaining.length > 0) {
        setActiveLocalPlayerId(remaining[0].id);
      } else {
        // Everyone answered, switch back to asker to see results and control turn
        setActiveLocalPlayerId(currentGameState.currentPlayerId);
      }
    }

    setResponseInput('');
    setResponseImage(null);
  };

  const skipResponse = () => {
    const currentGameState = gameStateRef.current;
    if (!currentGameState || !isAnswerer) return;
    
    const currentResponderId = isLocal ? activeLocalPlayerId! : playerId;
    const newResponses = { 
      ...(currentGameState.responses || {}), 
      [currentResponderId]: { 
        text: 'Skipped',
        image: null
      } 
    };

    updateGameState({
      ...currentGameState,
      responses: newResponses,
      reactions: currentGameState.reactions || {}
    });

    // Local mode auto-switch logic (same as submit)
    if (isLocal) {
      const allAnswerers = currentGameState.mode === 'one-on-one' 
        ? currentGameState.players.filter(p => p.id === currentGameState.targetPlayerId)
        : currentGameState.players.filter(p => p.id !== currentGameState.currentPlayerId);
      
      const remaining = allAnswerers.filter(p => !newResponses[p.id]);
      if (remaining.length > 0) {
        setActiveLocalPlayerId(remaining[0].id);
      } else {
        setActiveLocalPlayerId(currentGameState.currentPlayerId);
      }
    }

    setResponseInput('');
    setResponseImage(null);
  };

  const handleCustomPromptSubmit = () => {
    if (!gameState || !customPromptText.trim() || !isAsker) return;
    
    const customPrompt = {
      id: 'custom-' + Math.random().toString(36).substring(2, 9),
      text: customPromptText.trim(),
      type: customPromptType,
      category: gameState.categories[0] || 'funny',
      minIntimacy: gameState.intimacyLevel,
      mode: [gameState.mode]
    };

    updateGameState({ 
      ...gameState, 
      currentPrompt: customPrompt, 
      responses: {} 
    });
    setCustomPromptMode(false);
    setCustomPromptText('');

    // Local mode auto-switch to first answerer
    if (isLocal) {
      const answerers = gameState.mode === 'one-on-one' 
        ? gameState.players.filter(p => p.id === gameState.targetPlayerId)
        : gameState.players.filter(p => p.id !== gameState.currentPlayerId);
      
      if (answerers.length > 0) {
        setActiveLocalPlayerId(answerers[0].id);
      }
    }
  };

  const handleReaction = (emoji: string) => {
    const currentId = isLocal ? activeLocalPlayerId : playerId;
    if (!currentId || !gameState) return;
    updateGameState({
      ...gameState,
      reactions: { ...(gameState.reactions || {}), [currentId]: emoji },
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-neutral-950 text-white">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-12 h-12 border-4 border-rose-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!gameState) return null;

  const effectivePlayerId = isLocal ? activeLocalPlayerId : playerId;
  const isAsker = gameState.currentPlayerId === effectivePlayerId;
  
  // In group mode, everyone except the asker can respond
  // In one-on-one, only the target player can respond
  const isAnswerer = gameState.mode === 'one-on-one' 
    ? gameState.targetPlayerId === effectivePlayerId
    : gameState.currentPlayerId !== effectivePlayerId;

  const currentPlayer = gameState.players.find(p => p.id === gameState.currentPlayerId);
  const targetPlayer = gameState.players.find(p => p.id === gameState.targetPlayerId);
  const activePlayer = gameState.players.find(p => p.id === effectivePlayerId);
  
  const hasResponded = effectivePlayerId && gameState.responses?.[effectivePlayerId];
  const allAnswerers = gameState.mode === 'one-on-one' 
    ? [targetPlayer].filter(Boolean)
    : gameState.players.filter(p => p.id !== gameState.currentPlayerId);
  
  const allResponded = allAnswerers.every(p => gameState.responses?.[p.id]);
  const typingNames = gameState.players.filter(p => remoteTyping[p.id] && p.id !== playerId).map(p => p.displayName || p.name);
  const isTargetTyping = typingNames.length > 0;

  const reactions = [
    { emoji: '😂', label: 'Funny' },
    { emoji: '😳', label: 'Shocked' },
    { emoji: '❤️', label: 'Love' },
    { emoji: '😏', label: 'Spicy' },
    { emoji: '🔥', label: 'Hot' },
    { emoji: '👏', label: 'Bravo' },
  ];

  const getBgColor = () => {
    if (!gameState) return 'bg-neutral-950';
    switch (gameState.intimacyLevel) {
      case 1: return 'bg-emerald-950/20';
      case 2: return 'bg-amber-950/20';
      case 3: return 'bg-rose-950/20';
      default: return 'bg-neutral-950';
    }
  };

  return (
    <div className={cn(
      "min-h-screen flex flex-col transition-colors duration-1000",
      getBgColor()
    )}>
      <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />
      
      <SpicyPassModal 
        isOpen={showSpicyPass}
        onClose={() => setShowSpicyPass(false)}
      />
      
      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)}
        soundEnabled={soundEnabled}
        setSoundEnabled={(enabled) => {
          if (enabled !== soundEnabled) onToggleSound();
        }}
        isHost={isLocal || gameState.players.find(p => p.id === playerId)?.isHost || false}
        intimacyLevel={gameState.intimacyLevel as any}
        setIntimacyLevel={handleUpdateIntimacy}
        categories={gameState.categories}
        setCategories={handleUpdateCategories}
        onUpdateRoomSettings={handleUpdateRoomSettings}
        isPremium={isPremium}
        onSpicyAttempt={() => setShowSpicyPass(true)}
      />
      
      {showExitConfirm && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Confirm exit">
          <div className="absolute inset-0 bg-black/90" onClick={() => setShowExitConfirm(false)} />
          <div className="relative w-full max-w-sm bg-neutral-900 border border-white/10 rounded-[2rem] p-6 text-center">
            <h2 className="text-xl font-black text-white mb-2">Leave {isLocal ? 'this party' : 'this room'}?</h2>
            <p className="text-white/50 text-sm mb-6">{!isLocal && gameState.players.find(p => p.id === playerId)?.isHost
              ? 'You are the host — exiting closes this room permanently for everyone. It cannot be reopened.'
              : isLocal ? 'This local party will end on this device.' : 'You can rejoin later with the room code while the room is open.'}</p>
            <div className="flex gap-3">
              <button onClick={() => setShowExitConfirm(false)} className="flex-1 py-3 bg-white/5 text-white font-bold rounded-2xl">Stay</button>
              <button onClick={confirmExit} className="flex-1 py-3 bg-rose-500 text-white font-bold rounded-2xl">Exit</button>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] w-full max-w-sm px-4"
          >
            <div className="bg-rose-500 text-white p-4 rounded-2xl shadow-2xl flex items-center gap-3 border border-white/20">
              <Flame className="w-6 h-6 shrink-0" />
              <p className="text-sm font-bold">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <HistoryModal 
        isOpen={showHistory} 
        onClose={() => setShowHistory(false)} 
        history={gameState.history || []} 
        players={gameState.players}
      />

      {/* Header */}
      <header className="p-4 flex items-center justify-between border-b border-white/10 bg-black/90 sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-rose-500 rounded-full flex items-center justify-center shadow-lg shadow-rose-500/20">
            <Flame className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight text-white italic uppercase italic">SpicyCircle</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHelp(true)}
            className="p-2 bg-white/5 hover:bg-white/10 text-white/60 rounded-full transition-all"
            title="Help" aria-label="Help"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
          
          <button
            onClick={() => setShowHistory(true)}
            className="p-2 bg-white/5 hover:bg-white/10 text-white/60 rounded-full transition-all"
            title="History" aria-label="History"
          >
            <History className="w-5 h-5" />
          </button>

          <button
            onClick={() => setShowSettings(true)} aria-label="Settings"
            className="p-2 bg-white/5 hover:bg-white/10 text-white/60 rounded-full transition-all"
          >
            <Settings className="w-5 h-5" />
          </button>
          {!isLocal && (
            <button
              onClick={copyRoomCode} aria-label={`Copy room code ${roomCode}`}
              className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-full text-sm transition-all border border-white/10"
            >
              {copying ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              <span className="font-mono">{roomCode}</span>
            </button>
          )}
          {isLocal && (
            <div className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-black uppercase tracking-widest text-white/40 border border-white/10">
              Local Party
            </div>
          )}
          <button
            onClick={handleExit} aria-label={isLocal ? 'Exit party' : 'Exit room (host exit closes the room)'}
            title={isLocal ? 'Exit party' : 'Exit room'}
            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-full transition-all"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 max-w-2xl mx-auto w-full flex flex-col gap-6">
        {gameState.status === 'waiting' ? (
          <div className="flex flex-col gap-8 py-8">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold text-white">{isLocal ? 'Party Setup' : 'Lobby'}</h2>
              <p className="text-white/60">{isLocal ? 'Add players to start the circle' : gameState.players.length < 2 ? `Share code ${roomCode} — waiting for at least one more player.` : 'Everyone ready? The host can start the game.'}</p>
              {!isLocal && (
                <button onClick={shareRoom} className="mx-auto mt-3 px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-sm font-bold text-white transition-all">
                  Share room code {roomCode}
                </button>
              )}
            </div>

            {isLocal && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addLocalPlayer()}
                  placeholder="Player Name" maxLength={40} aria-label="New player name"
                  className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 focus:outline-none focus:border-rose-500 transition-all"
                />
                <button
                  onClick={addLocalPlayer}
                  className="px-6 bg-rose-500 text-white font-bold rounded-2xl"
                >
                  Add
                </button>
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white/40 uppercase tracking-wider px-2">Players ({gameState.players.length})</h3>
              <div className="grid gap-2">
                <AnimatePresence mode="popLayout">
                  {gameState.players.map((player) => (
                    <motion.div
                      key={player.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/10"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-rose-500 to-indigo-500 flex items-center justify-center text-lg" aria-hidden="true">
                          {player.avatar || (player.displayName || player.name)[0]}
                          {!isLocal && <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-neutral-950 ${player.online === false ? 'bg-white/30' : 'bg-emerald-400'}`} />}
                        </div>
                        <div>
                          <p className="text-white font-medium">{player.displayName || player.name}{player.isHost ? ' · Host' : ''}</p>
                          {!isLocal && <p className="text-xs text-white/40">{player.online === false ? 'Away — refresh or rejoin with the code' : 'Online'}</p>}
                        </div>
                      </div>
                      {isLocal && !player.isHost && gameState.players.length > 2 && (
                        <button
                          onClick={() => removeLocalPlayer(player.id)} aria-label={`Remove ${player.displayName || player.name}`}
                          className="text-white/20 hover:text-rose-500 transition-colors"
                        >
                          Remove
                        </button>
                      )}
                      {!isLocal && player.id === playerId && <span className="text-xs text-white/40 italic">You</span>}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {gameState.players.length === 0 && (
                  <div className="p-8 text-center border-2 border-dashed border-white/5 rounded-3xl text-white/20">
                    No players added yet
                  </div>
                )}
              </div>
            </div>

            {(isLocal || gameState.players.find(p => p.id === playerId)?.isHost) && (
              <div className="space-y-2 mt-4">
                <button
                  onClick={startGame}
                  disabled={gameState.players.length < 2}
                  className="w-full py-4 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 disabled:hover:bg-rose-500 text-white font-bold rounded-2xl shadow-xl shadow-rose-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Start Game
                </button>
                {gameState.players.length < 2 && (
                  <p className="text-[10px] text-center text-white/20 uppercase tracking-widest font-bold">
                    Need at least 2 players to start
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-8 py-4">
            {/* Game Board */}
            <div className="relative aspect-square max-w-sm mx-auto w-full flex items-center justify-center">
              {gameState.mode === 'group' ? (
                <div className="relative w-full h-full">
                  {/* Spinner UI */}
                  <motion.div
                    animate={{ rotate: isSpinning ? 360 * 5 : 0 }}
                    transition={{ duration: isSpinning ? 3 : 0, ease: "easeOut" }}
                    className="w-full h-full rounded-full border-8 border-white/10 flex items-center justify-center relative overflow-hidden bg-white/5"
                  >
                    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                      <div className="border-r border-b border-white/10" />
                      <div className="border-b border-white/10" />
                      <div className="border-r border-white/10" />
                      <div />
                    </div>
                    <div className="z-10 text-center">
                      <Users className="w-12 h-12 text-white/20 mx-auto mb-2" />
                      <p className="text-white/40 font-bold uppercase tracking-widest text-xs">Spinner</p>
                    </div>
                  </motion.div>
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2 w-4 h-8 bg-rose-500 rounded-full z-20 shadow-lg" />
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-6">
                  <div className="relative">
                    <motion.div
                      animate={{ scale: [1, 1.1, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="w-48 h-48 rounded-full bg-rose-500/10 border-2 border-rose-500/30 flex items-center justify-center"
                    >
                      <Heart className="w-24 h-24 text-rose-500 fill-rose-500/20" />
                    </motion.div>
                    <div className="absolute -top-4 -right-4 bg-rose-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
                      Turn {gameState.turnIndex + 1}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Turn Info */}
            <div className="text-center space-y-4">
              <AnimatePresence mode="wait">
                {!gameState.currentPlayerId ? (
                  <motion.div
                    key="no-player"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                  >
                    <button
                      onClick={spin}
                      disabled={isSpinning || (!isLocal && !gameState.players.find(p => p.id === playerId)?.isHost)}
                      className="px-8 py-4 bg-indigo-500 hover:bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-500/20 transition-all flex items-center justify-center gap-2 mx-auto"
                    >
                      <RotateCcw className={cn("w-5 h-5", isSpinning && "animate-spin")} />
                      {isSpinning ? 'Spinning...' : !isLocal && !gameState.players.find(p => p.id === playerId)?.isHost ? 'Waiting for host to pick...' : 'Pick a Player'}
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="player-turn"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="space-y-6"
                  >
                    <div className="space-y-2">
                      <p className="text-white/40 text-sm uppercase tracking-widest font-bold">Current Turn</p>
                      <h2 className="text-4xl font-black text-white tracking-tight">
                        {!gameState.currentPrompt ? (
                          isAsker ? "It's YOUR Turn to Ask!" : `${currentPlayer?.displayName || currentPlayer?.name} is Picking...`
                        ) : (
                          !allResponded ? (
                            isAnswerer && !hasResponded ? "It's YOUR Turn to Answer!" : (
                              <div className="flex items-center gap-2">
                                <span>Waiting for others to reply...</span>
                                {isTargetTyping && (
                                  <motion.div 
                                    animate={{ opacity: [0.4, 1, 0.4] }}
                                    transition={{ duration: 1.5, repeat: Infinity }}
                                    className="text-rose-400 text-xs font-bold lowercase tracking-widest"
                                  >
                                    {typingNames.join(', ')} typing...
                                  </motion.div>
                                )}
                              </div>
                            )
                          ) : (
                            "Challenge Complete!"
                          )
                        )}
                      </h2>
                      {gameState.mode === 'one-on-one' && targetPlayer && (
                        <p className="text-rose-400 font-bold">
                          Target: {isAnswerer ? "YOU" : targetPlayer.displayName || targetPlayer.name}
                        </p>
                      )}
                      {gameState.mode === 'group' && gameState.currentPrompt && (
                        <p className="text-rose-400 font-bold">Everyone except the asker answers</p>
                      )}
                    </div>

                    {!gameState.currentPrompt ? (
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          onClick={() => handleSelectType('truth')}
                          disabled={!isAsker || generatingPrompt}
                          className="group relative overflow-hidden p-6 bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/10 rounded-3xl transition-all text-left"
                        >
                          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Sparkles className="w-12 h-12 text-blue-400" />
                          </div>
                          <span className="block text-blue-400 font-bold text-lg mb-1">Truth</span>
                          <span className="text-white/40 text-xs">{gameState.mode === 'one-on-one' ? `Pick for ${targetPlayer?.displayName || targetPlayer?.name || 'your partner'}` : 'Everyone else answers'}</span>
                        </button>
                        <button
                          onClick={() => handleSelectType('dare')}
                          disabled={!isAsker || generatingPrompt}
                          className="group relative overflow-hidden p-6 bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/10 rounded-3xl transition-all text-left"
                        >
                          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Flame className="w-12 h-12 text-rose-400" />
                          </div>
                          <span className="block text-rose-400 font-bold text-lg mb-1">Dare</span>
                          <span className="text-white/40 text-xs">{gameState.mode === 'one-on-one' ? `Pick for ${targetPlayer?.displayName || targetPlayer?.name || 'your partner'}` : 'Everyone else answers'}</span>
                        </button>

                        {isAsker && (
                          <div className="col-span-2 mt-2">
                            {!customPromptMode ? (
                              <button
                                onClick={() => setCustomPromptMode(true)}
                                className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-white/40 hover:text-white transition-all"
                              >
                                <PenTool className="w-4 h-4" />
                                Write Your Own
                              </button>
                            ) : (
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-3 p-4 bg-white/5 border border-white/10 rounded-3xl"
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-[10px] font-black uppercase tracking-widest text-rose-500">Custom Challenge</span>
                                  <button onClick={() => setCustomPromptMode(false)} className="text-white/20 hover:text-white"><X className="w-4 h-4" /></button>
                                </div>
                                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Custom challenge type">
                                  {(['truth', 'dare'] as const).map(t => (
                                    <button key={t} type="button" aria-pressed={customPromptType === t} onClick={() => setCustomPromptType(t)}
                                      className={`py-2 rounded-xl text-xs font-black uppercase tracking-widest border ${customPromptType === t ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white/5 border-white/10 text-white/40'}`}>{t}</button>
                                  ))}
                                </div>
                                <textarea
                                  value={customPromptText} maxLength={500} aria-label="Custom challenge text"
                                  onChange={(e) => setCustomPromptText(e.target.value)}
                                  placeholder="Type your truth or dare here..."
                                  className="w-full bg-black/20 border border-white/10 rounded-2xl p-4 text-sm focus:outline-none focus:border-rose-500 transition-all min-h-[100px] resize-none"
                                />
                                <button
                                  onClick={handleCustomPromptSubmit}
                                  disabled={!customPromptText.trim()}
                                  className="w-full py-3 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                                >
                                  Send Challenge
                                  <ArrowRight className="w-4 h-4" />
                                </button>
                              </motion.div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-8 bg-white/5 border border-white/10 rounded-3xl relative overflow-hidden"
                      >
                        <div className={cn(
                          "absolute top-0 left-0 w-1 h-full",
                          gameState.currentPrompt.type === 'truth' ? "bg-blue-500" : "bg-rose-500"
                        )} />
                        <div className="flex items-center gap-2 mb-4">
                          <span className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                            gameState.currentPrompt.type === 'truth' ? "bg-blue-500/20 text-blue-400" : "bg-rose-500/20 text-rose-400"
                          )}>
                            {gameState.currentPrompt.type}
                          </span>
                          <span className="text-white/20 text-[10px] font-black uppercase tracking-widest">
                            {gameState.currentPrompt.category}
                          </span>
                        </div>
                        <p className="text-2xl font-medium text-white leading-relaxed text-left">
                          {gameState.currentPrompt.text}
                        </p>

                        {/* Response Section (View Only for non-answerers or those who responded) */}
                        {(!isAnswerer || hasResponded) && (
                          <div className="mt-8 space-y-6">
                            <div className="space-y-4">
                              <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block">
                                Responses
                              </label>
                              {Object.keys(gameState.responses || {}).length > 0 ? (
                                <div className="space-y-6">
                                  {Object.entries(gameState.responses || {}).map(([pid, resp]) => {
                                    const p = gameState.players.find(pl => pl.id === pid);
                                    const r = resp as { text?: string | null; image?: string | null };
                                    return (
                                      <div key={pid} className="space-y-2">
                                        <div className="flex items-center gap-2">
                                          <div className="w-6 h-6 bg-rose-500 rounded-full flex items-center justify-center text-[10px] font-bold">
                                            {p?.avatar || p?.name[0]}
                                          </div>
                                          <span className="text-xs font-bold text-white/60">{p?.displayName || p?.name}</span>
                                        </div>
                                        <div className="space-y-3 pl-8">
                                          {r.text && (
                                            <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-white italic leading-relaxed">
                                              "{r.text}"
                                            </div>
                                          )}
                                          {r.image && (
                                            <div className="rounded-2xl overflow-hidden border border-white/10 aspect-video bg-black/20">
                                              <img src={r.image} alt="Response" className="w-full h-full object-cover" />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}

                                  {allResponded && (
                                    <>
                                      {/* Reactions Display */}
                                      <div className="flex flex-wrap gap-2 pt-4">
                                        <AnimatePresence mode="popLayout">
                                          {Object.entries(gameState.reactions || {}).map(([pid, emoji]) => {
                                            const p = gameState.players.find(pl => pl.id === pid);
                                            return (
                                              <motion.div
                                                key={`${pid}-${emoji}`}
                                                initial={{ scale: 0, y: 10 }}
                                                animate={{ scale: 1, y: 0 }}
                                                exit={{ scale: 0, opacity: 0 }}
                                                className="px-3 py-1 bg-white/5 border border-white/10 rounded-full flex items-center gap-2"
                                              >
                                                <motion.span 
                                                  animate={{ scale: [1, 1.5, 1] }}
                                                  className="text-lg"
                                                >
                                                  {emoji}
                                                </motion.span>
                                                <span className="text-[10px] text-white/40 font-bold uppercase">{p?.displayName || p?.name}</span>
                                              </motion.div>
                                            );
                                          })}
                                        </AnimatePresence>
                                      </div>

                                      {/* Reaction Picker */}
                                      <div className="flex flex-wrap gap-2 pt-2">
                                        {reactions.map((r) => (
                                          <button
                                            key={r.emoji}
                                            onClick={() => handleReaction(r.emoji)} aria-label={`React ${r.label}`} aria-pressed={gameState.reactions?.[effectivePlayerId || ''] === r.emoji}
                                            className="w-10 h-10 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full flex items-center justify-center transition-all active:scale-90"
                                          >
                                            {r.emoji}
                                          </button>
                                        ))}
                                      </div>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <div className="p-4 bg-white/5 border border-dashed border-white/10 rounded-2xl text-white/20 text-sm italic">
                                  Waiting for others to reply...
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {(isAsker || (!isLocal && gameState.players.find(p => p.id === playerId)?.isHost)) && (
                          <div className="mt-8 flex gap-3">
                            <button
                              onClick={() => {
                                if (allResponded) {
                                  confetti({
                                    particleCount: 100,
                                    spread: 70,
                                    origin: { y: 0.6 },
                                    colors: ['#f43f5e', '#6366f1', '#ffffff']
                                  });
                                }
                                handleNextTurn();
                              }}
                              className="flex-1 py-4 bg-white text-black font-bold rounded-2xl hover:bg-white/90 transition-all"
                            >
                              {allResponded ? "Next Turn" : "Done!"}
                            </button>
                            <button
                              onClick={handleNextTurn}
                              className="px-6 py-4 bg-white/5 hover:bg-white/10 text-white/60 font-bold rounded-2xl transition-all"
                            >
                              Skip
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {/* Recent History Preview */}
            {gameState.history && gameState.history.length > 0 && (
              <div className="space-y-3 mt-4">
                <div className="flex items-center justify-between px-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/20">Recent Rounds</span>
                  <button onClick={() => setShowHistory(true)} className="text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-400 transition-colors">View All</button>
                </div>
                <div className="grid gap-2">
                  {gameState.history.slice(0, 2).map((round, i) => (
                    <div key={i} className="p-3 bg-white/5 border border-white/5 rounded-2xl flex items-center gap-3 group hover:bg-white/10 transition-all cursor-pointer" onClick={() => setShowHistory(true)}>
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                        round.prompt.type === 'truth' ? "bg-indigo-500/20 text-indigo-400" : "bg-rose-500/20 text-rose-400"
                      )}>
                        {round.prompt.type === 'truth' ? <Heart className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white/80 truncate">{round.prompt.text}</p>
                        <p className="text-[10px] text-white/40 uppercase tracking-widest">{Object.keys(round.responses).length} responses</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-white/10 group-hover:text-white/40 transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer / Players List */}
      <footer className="p-4 bg-black/90 border-t border-white/10">
        <div className="flex items-center gap-3 overflow-x-auto pb-2 no-scrollbar">
            {gameState.players.map((player) => (
            <div
              key={player.id}
              onClick={() => {
                if (isAsker && gameState.mode === 'one-on-one' && !gameState.currentPrompt) {
                  setTarget(player.id);
                }
              }}
              className={cn(
                "flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-full border transition-all",
                gameState.currentPlayerId === player.id
                  ? "bg-rose-500/20 border-rose-500 text-rose-400"
                  : gameState.targetPlayerId === player.id
                    ? "bg-indigo-500/20 border-indigo-500 text-indigo-400"
                    : "bg-white/5 border-white/10 text-white/40",
                isAsker && gameState.mode === 'one-on-one' && !gameState.currentPrompt && player.id !== effectivePlayerId && "cursor-pointer hover:bg-white/10"
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold",
                gameState.currentPlayerId === player.id ? "bg-rose-500 text-white" : 
                gameState.targetPlayerId === player.id ? "bg-indigo-500 text-white" : "bg-white/10"
              )}>
                {player.avatar || (player.displayName || player.name)[0]}
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-medium whitespace-nowrap leading-none">{player.displayName || player.name}</span>
                {gameState.currentPlayerId === player.id && <span className="text-[8px] font-black uppercase tracking-tighter opacity-60">Asker</span>}
                {gameState.targetPlayerId === player.id && <span className="text-[8px] font-black uppercase tracking-tighter opacity-60">Target</span>}
              </div>
            </div>
          ))}
        </div>
      </footer>

      {/* Local Mode Player Switcher */}
      {isLocal && gameState.status === 'playing' && (
        <div className="fixed bottom-24 left-4 right-4 sm:right-auto z-[120] flex flex-col gap-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-white/40 px-2">Playing As</p>
          <div className="flex flex-wrap gap-2">
            {gameState.players.map(p => (
              <button
                key={p.id}
                onClick={() => switchLocalPlayer(p.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all border",
                  activeLocalPlayerId === p.id 
                    ? "bg-rose-500 border-rose-400 text-white shadow-lg shadow-rose-500/20" 
                    : "bg-white/5 border-white/10 text-white/40 hover:bg-white/10"
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Response Dialogue Box (Modal) */}
      <AnimatePresence>
        {isAnswerer && !hasResponded && gameState.currentPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/95"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="w-full max-w-lg bg-neutral-900 border border-white/10 rounded-[3rem] p-8 shadow-2xl relative overflow-hidden"
            >
              <div className={cn(
                "absolute top-0 left-0 w-full h-2",
                gameState.currentPrompt.type === 'truth' ? "bg-blue-500" : "bg-rose-500"
              )} />

              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                    gameState.currentPrompt.type === 'truth' ? "bg-blue-500/20 text-blue-400" : "bg-rose-500/20 text-rose-400"
                  )}>
                    {gameState.currentPrompt.type}
                  </span>
                  <span className="text-white/20 text-[10px] font-black uppercase tracking-widest">
                    {gameState.currentPrompt.category}
                  </span>
                </div>
                <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center">
                  <Flame className="w-5 h-5 text-rose-500" />
                </div>
              </div>

              <h3 className="text-xl font-bold text-white/40 mb-2 uppercase tracking-widest text-sm">
                🔔 {currentPlayer?.displayName || currentPlayer?.name} chose {gameState.currentPrompt.type.toUpperCase()}
              </h3>
              <p className="text-3xl font-black text-white leading-tight mb-8">
                {gameState.currentPrompt.text}
              </p>

              <div className="space-y-4">
                {gameState.currentPrompt.type === 'truth' ? (
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block">Your Reply</label>
                    <textarea
                      value={responseInput}
                      onChange={(e) => setResponseInput(e.target.value)}
                      placeholder="Type your answer..."
                      className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-rose-500 transition-all min-h-[120px] resize-none text-lg"
                    />
                  </div>
                ) : (
                  <div className="p-6 bg-white/5 border border-white/10 rounded-2xl text-center">
                    <p className="text-white/60 text-sm mb-4 italic">Complete the dare and upload proof if you want!</p>
                  </div>
                )}
                
                <div className="flex items-center gap-3">
                  <label className="flex-1 flex items-center justify-center gap-2 py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl cursor-pointer transition-all">
                    <Camera className="w-5 h-5 text-rose-400" />
                    <span className="text-sm font-bold text-white/60">
                      {responseImage ? 'Change Photo' : 'Add Photo'}
                    </span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageUpload} 
                      className="hidden" 
                    />
                  </label>
                  {responseImage && (
                    <button 
                      onClick={() => setResponseImage(null)}
                      className="p-4 bg-rose-500/10 text-rose-500 rounded-2xl"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  )}
                </div>

                {responseImage && (
                  <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-video bg-black/20">
                    <img src={responseImage} alt="Response" className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <button
                    onClick={submitResponse}
                    disabled={gameState.currentPrompt.type === 'truth' && !responseInput.trim() && !responseImage}
                    className="col-span-2 py-5 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-black rounded-2xl transition-all text-lg shadow-xl shadow-rose-500/20"
                  >
                    {gameState.currentPrompt.type === 'truth' ? 'Submit Response' : 'Done!'}
                  </button>
                  <button
                    onClick={skipResponse}
                    className="col-span-2 py-3 bg-white/5 hover:bg-white/10 text-white/40 font-bold rounded-2xl transition-all text-sm"
                  >
                    Skip this {gameState.currentPrompt.type === 'dare' ? 'Dare' : 'Truth'}
                  </button>
                </div>
              </div>

              {/* Dare Submission Confirmation Overlay */}
              <AnimatePresence>
                {showDareConfirmation && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-[120] bg-black/95 flex items-center justify-center p-8 rounded-[3rem]"
                  >
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      className="text-center space-y-6"
                    >
                      <div className="w-16 h-16 bg-rose-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-rose-500/20">
                        <Flame className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h4 className="text-xl font-black text-white tracking-tight">Confirm Completion</h4>
                        <p className="text-white/40 text-sm mt-2">Are you sure you have completed this dare? This will finalize your response.</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => setShowDareConfirmation(false)}
                          className="py-4 bg-white/5 hover:bg-white/10 text-white/60 font-bold rounded-2xl transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={submitResponse}
                          className="py-4 bg-rose-500 hover:bg-rose-600 text-white font-black rounded-2xl transition-all shadow-lg shadow-rose-500/20"
                        >
                          Confirm
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
