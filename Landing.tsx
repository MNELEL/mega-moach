import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Rocket, Settings, Play } from 'lucide-react';

export default function Landing() {
  const [pin, setPin] = useState('');
  const [name, setName] = useState('');
  const navigate = useNavigate();

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin && name) {
      // Store name in sessionStorage so PlayerController can use it
      sessionStorage.setItem('playerName', name);
      navigate(`/play/${pin}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4" dir="rtl">
      <div className="max-w-md w-full bg-slate-900 p-8 rounded-3xl border border-cyan-500/30 shadow-[0_0_50px_rgba(6,182,212,0.15)] text-center">
        <Rocket className="w-16 h-16 text-cyan-400 mx-auto mb-6" />
        <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 mb-8">
          טריוויה חללית
        </h1>

        <form onSubmit={handleJoin} className="space-y-4 mb-8">
          <input
            type="text"
            placeholder="קוד משחק (PIN)"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="w-full bg-slate-800 text-white text-center text-2xl p-4 rounded-xl border border-slate-700 focus:outline-none focus:border-cyan-400"
            required
            maxLength={4}
          />
          <input
            type="text"
            placeholder="כינוי"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-slate-800 text-white text-center text-xl p-4 rounded-xl border border-slate-700 focus:outline-none focus:border-cyan-400"
            required
          />
          <button
            type="submit"
            className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-xl p-4 rounded-xl hover:scale-105 transition-transform flex items-center justify-center gap-2"
          >
            <Play className="w-6 h-6" />
            הצטרף למשחק
          </button>
        </form>

        <div className="pt-6 border-t border-slate-800">
          <button
            onClick={() => navigate('/admin')}
            className="text-slate-400 hover:text-white flex items-center justify-center gap-2 mx-auto transition-colors"
          >
            <Settings className="w-5 h-5" />
            ממשק ניהול למנחים
          </button>
        </div>
      </div>
    </div>
  );
}
