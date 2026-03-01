import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Rocket, Phone, Globe, Users, Play, ArrowLeft, Trophy } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { playSound } from '../utils/sound';

interface Player {
  id: string;
  name: string;
  score: number;
  type: 'web' | 'phone';
  hasAnswered: boolean;
  lastPointsEarned: number;
}

interface Game {
  pin: string;
  state: 'lobby' | 'question' | 'leaderboard' | 'media' | 'end';
  currentQuestionIndex: number;
  questions: any[];
  players: Record<string, Player>;
  questionStartTime: number;
  timeLimit: number;
}

export default function GameHost() {
  const { pin } = useParams();
  const navigate = useNavigate();
  const [socket, setSocket] = useState<any>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const [questionKey, setQuestionKey] = useState(0);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    newSocket.emit('host:join', pin);

    newSocket.on('game:update', (updatedGame: Game) => {
      setGame((prevGame) => {
        // State transitions
        if (prevGame && updatedGame.state !== prevGame.state) {
          if (updatedGame.state === 'question') {
            setQuestionKey(prev => prev + 1);
            setTimeLeft(updatedGame.timeLimit || 15);
            playSound('question_start');
            setTimeout(() => playSound('tension'), 500);
          } else if (updatedGame.state === 'leaderboard') {
            playSound('results');
          } else if (updatedGame.state === 'end') {
            playSound('win');
            confetti({
              particleCount: 150,
              spread: 100,
              origin: { y: 0.6 }
            });
          } else if (updatedGame.state === 'lobby') {
            playSound('waiting');
          }
        } else if (!prevGame && updatedGame.state === 'lobby') {
          // Initial load into lobby
          playSound('waiting');
        }

        // Player joined sound
        if (prevGame && Object.keys(updatedGame.players).length > Object.keys(prevGame.players).length) {
          playSound('join');
        }

        // Player answered sound
        if (prevGame && updatedGame.state === 'question') {
          const prevAnswered = (Object.values(prevGame.players) as Player[]).filter(p => p.hasAnswered).length;
          const currAnswered = (Object.values(updatedGame.players) as Player[]).filter(p => p.hasAnswered).length;
          if (currAnswered > prevAnswered) {
            playSound('pop');
          }
        }

        return updatedGame;
      });
    });

    newSocket.on('error', (msg) => {
      alert(msg);
      navigate('/admin');
    });

    return () => {
      newSocket.disconnect();
    };
  }, [pin, navigate]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (game?.state === 'question' && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (game?.state === 'question' && timeLeft === 0) {
      // Time's up, move to leaderboard automatically
      playSound('question_end');
      socket?.emit('host:next', pin);
    }
    return () => clearInterval(timer);
  }, [game?.state, timeLeft, socket, pin]);

  if (!game) return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">טוען...</div>;

  const handleStart = () => socket?.emit('host:start', pin);
  const handleNext = () => socket?.emit('host:next', pin);

  const playersList = Object.values(game.players) as Player[];
  const currentItem = game.questions[game.currentQuestionIndex];

  if (game.state === 'lobby') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-8" dir="rtl">
        <div className="text-center mb-12 animate-pulse">
          <div className="inline-block px-6 py-2 rounded-full border border-cyan-500/50 bg-cyan-900/30 text-cyan-300 font-mono tracking-widest mb-6">
            STATUS: WAITING FOR CREW
          </div>
          <h1 className="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-cyan-400 mb-4 drop-shadow-[0_0_30px_rgba(6,182,212,0.8)]">
            התחברו לסיפון!
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 w-full max-w-5xl mb-12">
          <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-10 border border-blue-500/50 text-center shadow-[0_0_50px_rgba(59,130,246,0.1)]">
            <Globe className="w-16 h-16 text-blue-400 mx-auto mb-6" />
            <h2 className="text-3xl font-bold mb-4 text-white">חיבור דיגיטלי (סמארטפון)</h2>
            <div className="bg-black/50 p-4 rounded-2xl border border-blue-800 mb-4">
              <span className="text-4xl font-mono text-blue-400">{window.location.host}</span>
            </div>
            <p className="text-xl">קוד משחק: <strong className="text-white text-3xl font-mono bg-blue-600/30 px-4 py-1 rounded">{pin}</strong></p>
          </div>

          <div className="bg-slate-900/60 backdrop-blur-xl rounded-3xl p-10 border border-emerald-500/50 text-center shadow-[0_0_50px_rgba(16,185,129,0.1)]">
            <Phone className="w-16 h-16 text-emerald-400 mx-auto mb-6" />
            <h2 className="text-3xl font-bold mb-4 text-white">חיבור קולי (טלפון כשר)</h2>
            <div className="bg-black/50 p-4 rounded-2xl border border-emerald-800 mb-4">
              <span className="text-5xl font-mono text-emerald-400" dir="ltr">077-999-1234</span>
            </div>
            <p className="text-xl">קוד חיוג: <strong className="text-white text-3xl font-mono bg-emerald-600/30 px-4 py-1 rounded">{pin}#</strong></p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-6">
          <div className="text-2xl text-slate-400 flex items-center gap-2">
            <Users className="w-6 h-6" />
            {playersList.length} שחקנים מחוברים
          </div>
          <div className="flex flex-wrap gap-2 justify-center max-w-3xl mb-6">
            {playersList.map(p => (
              <span key={p.id} className="bg-slate-800 px-4 py-2 rounded-full text-sm border border-slate-700">
                {p.name} {p.type === 'phone' ? '📞' : '📱'}
              </span>
            ))}
          </div>

          <button onClick={handleStart} className="bg-white text-black text-3xl font-black px-12 py-4 rounded-full shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105 transition-transform flex items-center gap-3">
            התחילו שיגור! <Rocket className="w-8 h-8" />
          </button>
        </div>
      </div>
    );
  }

  if (game.state === 'question') {
    const colors = ['from-rose-600 to-red-700', 'from-blue-600 to-indigo-700', 'from-amber-500 to-orange-600', 'from-emerald-500 to-green-700'];
    const answeredCount = playersList.filter(p => p.hasAnswered).length;

    return (
      <AnimatePresence mode="wait">
      <motion.div
        key={questionKey}
        initial={{ opacity: 0, x: 60 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -60 }}
        transition={{ duration: 0.4, ease: 'easeInOut' }}
        className="min-h-screen bg-slate-950 text-white flex flex-col p-8 overflow-hidden" dir="rtl">
        {/* Top Header */}
        <div className="flex justify-between items-center mb-12">
          <div className="flex items-center gap-6">
            <div className="relative">
              <div className="absolute -inset-2 bg-cyan-500 rounded-full blur opacity-20 animate-pulse"></div>
              <div className="relative text-5xl font-black text-cyan-400 bg-slate-900 px-8 py-4 rounded-3xl border-2 border-cyan-500/50 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                {timeLeft}
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-500 text-sm font-mono uppercase tracking-widest">Players Answered</div>
              <div className="text-3xl font-bold text-white">{answeredCount} <span className="text-slate-600">/</span> {playersList.length}</div>
            </div>
          </div>
          
          <div className="bg-slate-900/80 backdrop-blur-md px-8 py-4 rounded-3xl border border-white/10 flex items-center gap-8">
            <div className="text-center">
              <div className="text-[10px] text-slate-500 uppercase font-mono">Call to Join</div>
              <div className="text-2xl font-black text-emerald-400">077-999-1234</div>
            </div>
            <div className="w-px h-10 bg-white/10"></div>
            <div className="text-center">
              <div className="text-[10px] text-slate-500 uppercase font-mono">Game PIN</div>
              <div className="text-2xl font-black text-white">{pin}#</div>
            </div>
          </div>
        </div>

        <div className="flex-grow flex flex-col items-center justify-center max-w-6xl mx-auto w-full">
          <div className="relative w-full mb-16">
            <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-[3rem] blur opacity-20"></div>
            <div className="relative bg-slate-900/90 backdrop-blur-2xl p-16 rounded-[3rem] border border-white/10 shadow-2xl text-center flex flex-col items-center">
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-cyan-600 text-white px-8 py-2 rounded-full font-black text-lg shadow-lg">
                שאלה {game.currentQuestionIndex + 1}
              </div>
              <h2 className="text-5xl md:text-7xl font-black text-white leading-tight mb-6">{currentItem.text}</h2>
              
              {currentItem.questionFormat === 'image' && currentItem.mediaUrl && (
                <img src={currentItem.mediaUrl} alt="Question media" className="max-h-64 rounded-2xl border-4 border-slate-800 shadow-xl" />
              )}
              
              {currentItem.questionFormat === 'audio' && currentItem.mediaUrl && (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-20 h-20 bg-cyan-500/20 rounded-full flex items-center justify-center animate-pulse">
                    <Play className="w-10 h-10 text-cyan-400 fill-cyan-400" />
                  </div>
                  <audio src={currentItem.mediaUrl} autoPlay controls className="w-full max-w-md" />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
            {currentItem.options?.map((opt: string, i: number) => (
              <div key={i} className="relative group">
                <div className="absolute -inset-1 bg-white rounded-[2rem] blur opacity-0 group-hover:opacity-10 transition duration-500"></div>
                <div className={`relative bg-gradient-to-br ${colors[i % 4]} text-white text-4xl font-black p-12 rounded-[2rem] border-2 border-white/20 text-center shadow-xl transform transition-transform group-hover:scale-[1.02]`}>
                  <div className="absolute top-4 right-6 text-white/30 text-6xl font-black">{i + 1}</div>
                  {opt}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex justify-end">
          <button onClick={handleNext} className="group bg-slate-900 text-slate-400 px-10 py-4 rounded-full border border-white/5 hover:border-cyan-500/50 hover:text-cyan-400 transition-all flex items-center gap-3">
            דלג לתוצאות <Play className="w-5 h-5 group-hover:fill-cyan-400" />
          </button>
        </div>
      </motion.div>
      </AnimatePresence>
    );
  }

  if (game.state === 'media') {
    const isVideo = currentItem.mediaUrl?.toLowerCase().endsWith('.mp4');
    const isAudio = currentItem.mediaUrl?.toLowerCase().endsWith('.mp3') || currentItem.mediaUrl?.toLowerCase().endsWith('.wav');
    
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col p-8" dir="rtl">
        <div className="flex-grow flex flex-col items-center justify-center max-w-6xl mx-auto w-full text-center">
          <h2 className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-500 mb-12 drop-shadow-lg">{currentItem.mediaTitle}</h2>
          
          <div className="relative group">
            <div className="absolute -inset-4 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-[3rem] blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>
            <div className="relative shadow-2xl rounded-[2.5rem] inline-block max-w-full overflow-hidden border-4 border-slate-800 bg-slate-900">
              {isVideo ? (
                <video src={currentItem.mediaUrl} autoPlay loop className="w-full object-cover max-h-[60vh]" />
              ) : isAudio ? (
                <div className="p-20 flex flex-col items-center gap-6">
                  <div className="w-32 h-32 bg-cyan-500/20 rounded-full flex items-center justify-center animate-pulse">
                    <Play className="w-16 h-16 text-cyan-400 fill-cyan-400" />
                  </div>
                  <audio src={currentItem.mediaUrl} autoPlay controls className="w-full max-w-md" />
                  <p className="text-cyan-300 font-mono">מנגן קובץ שמע...</p>
                </div>
              ) : (
                <img src={currentItem.mediaUrl} alt="media" className="w-full object-cover max-h-[60vh]" />
              )}
            </div>
          </div>
        </div>
        
        <div className="mt-12 flex justify-between items-center bg-slate-900/50 p-6 rounded-3xl border border-white/5">
          <div className="flex items-center gap-4">
            <div className="bg-emerald-500 w-3 h-3 rounded-full animate-ping"></div>
            <span className="text-slate-400 font-mono">שידור חי פעיל</span>
          </div>
          <button onClick={handleNext} className="bg-white text-black text-2xl font-black px-12 py-4 rounded-full hover:bg-cyan-400 hover:text-white transition-all transform hover:scale-105 flex items-center gap-3 shadow-xl">
            המשך לשאלה הבאה <ArrowLeft className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  }

  if (game.state === 'leaderboard') {
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score).slice(0, 5);
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-8" dir="rtl">
        <h2 className="text-5xl font-black text-cyan-400 mb-12 flex items-center gap-4">
          <Trophy className="w-12 h-12 text-yellow-400" />
          טבלת מובילים
        </h2>
        
        <div className="w-full max-w-3xl space-y-4">
          {sortedPlayers.map((p, i) => (
            <div key={p.id} className="bg-slate-900 border border-slate-700 p-6 rounded-2xl flex justify-between items-center text-2xl">
              <div className="flex items-center gap-4">
                <span className={`font-bold ${i === 0 ? 'text-yellow-400 text-3xl' : i === 1 ? 'text-slate-300' : i === 2 ? 'text-amber-600' : 'text-slate-500'}`}>
                  #{i + 1}
                </span>
                <span>{p.name} {p.type === 'phone' ? '📞' : '📱'}</span>
              </div>
              <div className="font-mono text-cyan-400 font-bold">{p.score}</div>
            </div>
          ))}
        </div>

        <div className="mt-12">
          <button onClick={handleNext} className="bg-white text-black text-2xl font-black px-10 py-3 rounded-full hover:bg-cyan-400 hover:text-white transition-colors flex items-center gap-2">
            השאלה הבאה <ArrowLeft className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  }

  if (game.state === 'end') {
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score);
    const winner = sortedPlayers[0];
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-8 text-center" dir="rtl">
        <Trophy className="w-32 h-32 text-yellow-400 mb-8" />
        <h1 className="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 mb-4">
          המנצח הגדול!
        </h1>
        {winner && (
          <div className="text-5xl font-bold text-white mb-8">
            {winner.name} <span className="text-cyan-400 font-mono">({winner.score} נק')</span>
          </div>
        )}
        <button onClick={() => navigate('/admin')} className="mt-12 bg-slate-800 text-white px-8 py-3 rounded-full hover:bg-slate-700 transition-colors">
          חזרה למסך ניהול
        </button>
      </div>
    );
  }

  return null;
}
