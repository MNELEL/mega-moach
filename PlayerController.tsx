import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Rocket, CheckCircle, XCircle, Clock } from 'lucide-react';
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
}

export default function PlayerController() {
  const { pin } = useParams();
  const navigate = useNavigate();
  const [socket, setSocket] = useState<any>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  useEffect(() => {
    const name = sessionStorage.getItem('playerName');
    if (!name) {
      navigate('/');
      return;
    }

    const newSocket = io();
    setSocket(newSocket);

    newSocket.emit('player:join', { pin, name });

    newSocket.on('game:update', (updatedGame: Game) => {
      setGame(updatedGame);
      
      // Reset state on new question
      if (updatedGame.state === 'question') {
        const me = updatedGame.players[newSocket.id];
        if (me && !me.hasAnswered) {
          setHasAnswered(false);
          setIsCorrect(null);
        }
      }
    });

    newSocket.on('error', (msg) => {
      alert(msg);
      navigate('/');
    });

    return () => {
      newSocket.disconnect();
    };
  }, [pin, navigate]);

  const handleAnswer = (index: number) => {
    if (!hasAnswered && game?.state === 'question') {
      socket?.emit('player:answer', { pin, answerIndex: index });
      setHasAnswered(true);
      
      // Optimistically check if correct (we have the questions array, but ideally we shouldn't send correct answers to client)
      // For this simple implementation, we assume the client has the full game object.
      const currentQ = game.questions[game.currentQuestionIndex];
      const correct = index === currentQ.correct;
      setIsCorrect(correct);
      playSound(correct ? 'correct' : 'error');
    }
  };

  if (!game) return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">מתחבר...</div>;

  if (game.state === 'lobby') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4" dir="rtl">
        <Rocket className="w-16 h-16 text-cyan-400 mb-6 animate-bounce" />
        <h1 className="text-3xl font-bold mb-2">התחברת בהצלחה!</h1>
        <p className="text-slate-400">המתן לתחילת המשחק...</p>
      </div>
    );
  }

  if (game.state === 'question') {
    const colors = ['bg-rose-600', 'bg-blue-600', 'bg-amber-500', 'bg-emerald-500'];
    
    if (hasAnswered) {
      const me = game.players[socket?.id || ''];
      return (
        <div className={`min-h-screen text-white flex flex-col items-center justify-center p-4 ${isCorrect ? 'bg-emerald-600' : 'bg-rose-600'}`} dir="rtl">
          {isCorrect ? (
            <CheckCircle className="w-24 h-24 mb-6" />
          ) : (
            <XCircle className="w-24 h-24 mb-6" />
          )}
          <h1 className="text-4xl font-bold mb-2">{isCorrect ? 'תשובה נכונה!' : 'טעות...'}</h1>
          {isCorrect && me && (
            <div className="text-3xl font-mono font-bold mb-4 animate-bounce">
              +{me.lastPointsEarned}
            </div>
          )}
          <p className="text-white/80">המתן לתוצאות...</p>
          <div className="mt-8 text-xl">
            ניקוד כולל: <span className="font-mono font-bold">{me?.score || 0}</span>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col p-4" dir="rtl">
        <div className="flex-grow grid grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <button
              key={i}
              onClick={() => handleAnswer(i)}
              className={`${colors[i]} rounded-2xl shadow-lg active:scale-95 transition-transform`}
            />
          ))}
        </div>
      </div>
    );
  }

  if (game.state === 'leaderboard' || game.state === 'media') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4" dir="rtl">
        <Clock className="w-16 h-16 text-cyan-400 mb-6 animate-pulse" />
        <h1 className="text-3xl font-bold mb-2">הבט במסך המרכזי</h1>
      </div>
    );
  }

  if (game.state === 'end') {
    const me = game.players[socket?.id || ''];
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4 text-center" dir="rtl">
        <h1 className="text-4xl font-bold mb-4">המשחק הסתיים!</h1>
        {me && (
          <div className="text-2xl">
            הניקוד שלך: <span className="text-cyan-400 font-mono font-bold">{me.score}</span>
          </div>
        )}
        <button onClick={() => navigate('/')} className="mt-8 bg-slate-800 px-6 py-2 rounded-full">
          חזרה למסך הראשי
        </button>
      </div>
    );
  }

  return null;
}
