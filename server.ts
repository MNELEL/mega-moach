import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import twilio from 'twilio';
import { GoogleGenAI } from '@google/genai';
import multer from 'multer';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdf = require('pdf-parse');
import mammoth from 'mammoth';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
  },
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- Game State ---
interface Player {
  id: string;
  name: string;
  score: number;
  type: 'web' | 'phone';
  hasAnswered: boolean;
  answerTime: number;
  lastPointsEarned: number;
}

interface Question {
  id: string;
  type: 'question' | 'media';
  questionFormat?: 'text' | 'image' | 'audio';
  text?: string;
  options?: string[];
  correct?: number; // 0-3
  mediaUrl?: string;
  mediaTitle?: string;
}

interface Game {
  pin: string;
  hostId: string;
  state: 'lobby' | 'question' | 'leaderboard' | 'media' | 'end';
  currentQuestionIndex: number;
  questions: Question[];
  players: Record<string, Player>;
  questionStartTime: number;
  timeLimit: number;
}

const games: Record<string, Game> = {};

// Helper to generate a 4-digit PIN
function generatePin() {
  let pin;
  do {
    pin = Math.floor(1000 + Math.random() * 9000).toString();
  } while (games[pin]);
  return pin;
}

// --- HTTP API ---

// File upload and text extraction
app.post('/api/upload-extract', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    let text = '';
    const buffer = req.file.buffer;
    const mimetype = req.file.mimetype;

    if (mimetype === 'application/pdf') {
      const data = await pdf(buffer);
      text = data.text;
    } else if (
      mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimetype === 'application/msword'
    ) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (mimetype === 'text/plain') {
      text = buffer.toString('utf8');
    } else {
      return res.status(400).json({ error: 'Unsupported file type' });
    }

    res.json({ text: text.substring(0, 50000) }); // Limit text size for Gemini
  } catch (error) {
    console.error('Extraction error:', error);
    res.status(500).json({ error: 'Failed to extract text from file' });
  }
});

// Create a new game
app.post('/api/games', (req, res) => {
  const { questions, timeLimit } = req.body;
  const pin = generatePin();
  games[pin] = {
    pin,
    hostId: '',
    state: 'lobby',
    currentQuestionIndex: 0,
    questions: questions || [],
    players: {},
    questionStartTime: 0,
    timeLimit: timeLimit || 15,
  };
  res.json({ pin });
});

// --- Twilio Webhooks ---
const VoiceResponse = twilio.twiml.VoiceResponse;

// Incoming call
app.post('/api/twilio/voice', (req, res) => {
  const twiml = new VoiceResponse();
  const gather = twiml.gather({
    numDigits: 4,
    action: '/api/twilio/gather-pin',
    method: 'POST',
    timeout: 10,
  });
  gather.say({ language: 'he-IL' }, 'ברוכים הבאים למשחק הטריוויה. אנא הקישו את קוד המשחק בן ארבע ספרות.');
  twiml.say({ language: 'he-IL' }, 'לא התקבל קוד. להתראות.');
  
  res.type('text/xml');
  res.send(twiml.toString());
});

// Gather PIN
app.post('/api/twilio/gather-pin', (req, res) => {
  const digits = req.body.Digits;
  const callSid = req.body.CallSid;
  const twiml = new VoiceResponse();

  if (games[digits]) {
    const game = games[digits];
    if (game.state !== 'lobby') {
      twiml.say({ language: 'he-IL' }, 'המשחק כבר התחיל. לא ניתן להצטרף.');
      twiml.hangup();
    } else {
      // Add phone player
      const playerId = callSid;
      game.players[playerId] = {
        id: playerId,
        name: 'שחקן טלפוני ' + Object.keys(game.players).length,
        score: 0,
        type: 'phone',
        hasAnswered: false,
        answerTime: 0,
        lastPointsEarned: 0,
      };
      
      io.to(digits).emit('game:update', game);
      
      twiml.say({ language: 'he-IL' }, 'התחברתם בהצלחה למשחק. המתינו לתחילת השאלה.');
      twiml.redirect('/api/twilio/wait-for-question?pin=' + digits);
    }
  } else {
    twiml.say({ language: 'he-IL' }, 'קוד המשחק שגוי.');
    twiml.redirect('/api/twilio/voice');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

// Wait for question (Looping wait)
app.post('/api/twilio/wait-for-question', (req, res) => {
  const pin = req.query.pin as string;
  const twiml = new VoiceResponse();
  
  const game = games[pin];
  if (!game) {
    twiml.say({ language: 'he-IL' }, 'המשחק הסתיים.');
    twiml.hangup();
    return res.type('text/xml').send(twiml.toString());
  }

  if (game.state === 'question') {
    const gather = twiml.gather({
      numDigits: 1,
      action: '/api/twilio/gather-answer?pin=' + pin,
      method: 'POST',
      timeout: game.timeLimit || 15,
    });
    gather.say({ language: 'he-IL' }, 'שאלה חדשה! הקישו אחת עד ארבע כדי לענות.');
  } else {
    twiml.pause({ length: 5 });
    twiml.redirect('/api/twilio/wait-for-question?pin=' + pin);
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

// Gather Answer
app.post('/api/twilio/gather-answer', (req, res) => {
  const pin = req.query.pin as string;
  const digits = req.body.Digits;
  const callSid = req.body.CallSid;
  const twiml = new VoiceResponse();

  const game = games[pin];
  if (game && game.state === 'question') {
    const player = game.players[callSid];
    if (player && !player.hasAnswered) {
      const answerIndex = parseInt(digits) - 1;
      const currentQ = game.questions[game.currentQuestionIndex];
      
      player.hasAnswered = true;
      player.answerTime = Date.now();
      
      if (answerIndex === currentQ.correct) {
        // Calculate score based on speed
        const timeTaken = player.answerTime - game.questionStartTime;
        const maxTime = (game.timeLimit || 15) * 1000;
        const score = Math.max(10, Math.floor(1000 * (1 - timeTaken / maxTime)));
        player.score += score;
        player.lastPointsEarned = score;
      } else {
        player.lastPointsEarned = 0;
      }
      
      io.to(pin).emit('game:update', game);
      twiml.say({ language: 'he-IL' }, 'תשובתכם נקלטה. המתינו לתוצאות.');
    } else {
      twiml.say({ language: 'he-IL' }, 'כבר עניתם על שאלה זו.');
    }
  } else {
    twiml.say({ language: 'he-IL' }, 'הזמן עבר.');
  }

  twiml.redirect('/api/twilio/wait-for-question?pin=' + pin);
  res.type('text/xml');
  res.send(twiml.toString());
});

// --- WebSockets ---
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('host:join', (pin) => {
    const game = games[pin];
    if (game) {
      game.hostId = socket.id;
      socket.join(pin);
      socket.emit('game:update', game);
    } else {
      socket.emit('error', 'Game not found');
    }
  });

  socket.on('player:join', ({ pin, name }) => {
    const game = games[pin];
    if (game && game.state === 'lobby') {
      game.players[socket.id] = {
        id: socket.id,
        name,
        score: 0,
        type: 'web',
        hasAnswered: false,
        answerTime: 0,
        lastPointsEarned: 0,
      };
      socket.join(pin);
      io.to(pin).emit('game:update', game);
      socket.emit('player:joined', { id: socket.id });
    } else {
      socket.emit('error', 'Cannot join game');
    }
  });

  socket.on('host:start', (pin) => {
    const game = games[pin];
    if (game && game.hostId === socket.id) {
      game.currentQuestionIndex = 0;
      const firstItem = game.questions[0];
      game.state = firstItem.type === 'question' ? 'question' : 'media';
      game.questionStartTime = Date.now();
      
      // Reset answers
      Object.values(game.players).forEach(p => {
        p.hasAnswered = false;
        p.answerTime = 0;
        p.lastPointsEarned = 0;
      });
      
      io.to(pin).emit('game:update', game);
    }
  });

  socket.on('host:next', (pin) => {
    const game = games[pin];
    if (game && game.hostId === socket.id) {
      if (game.state === 'question' || game.state === 'media') {
        game.state = 'leaderboard';
      } else if (game.state === 'leaderboard') {
        game.currentQuestionIndex++;
        if (game.currentQuestionIndex >= game.questions.length) {
          game.state = 'end';
        } else {
          const nextItem = game.questions[game.currentQuestionIndex];
          game.state = nextItem.type === 'question' ? 'question' : 'media';
          game.questionStartTime = Date.now();
          
          // Reset answers
          Object.values(game.players).forEach(p => {
            p.hasAnswered = false;
            p.answerTime = 0;
            p.lastPointsEarned = 0;
          });
        }
      }
      io.to(pin).emit('game:update', game);
    }
  });

  socket.on('player:answer', ({ pin, answerIndex }) => {
    const game = games[pin];
    if (game && game.state === 'question') {
      const player = game.players[socket.id];
      if (player && !player.hasAnswered) {
        const currentQ = game.questions[game.currentQuestionIndex];
        player.hasAnswered = true;
        player.answerTime = Date.now();
        
        if (answerIndex === currentQ.correct) {
          const timeTaken = player.answerTime - game.questionStartTime;
          const maxTime = (game.timeLimit || 15) * 1000;
          const score = Math.max(10, Math.floor(1000 * (1 - timeTaken / maxTime)));
          player.score += score;
          player.lastPointsEarned = score;
        } else {
          player.lastPointsEarned = 0;
        }
        
        io.to(pin).emit('game:update', game);
      }
    }
  });

  socket.on('disconnect', () => {
    // Optional: handle player disconnects (remove from game if in lobby)
  });
});

// --- Vite Middleware ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
