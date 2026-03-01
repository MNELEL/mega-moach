import { useState, useEffect } from 'react';
import { setCustomSound } from '../../utils/sound';
import { useNavigate } from 'react-router-dom';
import { Rocket, Trash, Image as ImageIcon, Bot, Plus, Play, Save, Info, FileUp, Download, Package, BookOpen, Settings, GripVertical, Type, Music, Video, RotateCcw, Volume2 } from 'lucide-react';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';
import { Reorder } from 'framer-motion';

interface Question {
  id: string;
  type: 'question' | 'media';
  questionFormat?: 'text' | 'image' | 'audio';
  text?: string;
  options?: string[];
  correct?: number;
  mediaUrl?: string;
  mediaTitle?: string;
  category?: string;
}

export default function Admin() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [aiTopic, setAiTopic] = useState('');
  const [notebookLmText, setNotebookLmText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [timeLimit, setTimeLimit] = useState(15);
  const [maxQuestions, setMaxQuestions] = useState(10);
  const [customSoundNames, setCustomSoundNames] = useState<Record<string, string>>({});
  const navigate = useNavigate();

  // Load saved questions from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('trivia_questions');
    if (saved) {
      setQuestions(JSON.parse(saved));
    } else {
      // Default questions
      setQuestions([
        {
          id: '1',
          type: 'question',
          text: 'באיזה כוכב לכת אנחנו?',
          options: ['מאדים', 'כדור הארץ', 'צדק', 'שבתאי'],
          correct: 1,
          category: 'כללי',
        },
        {
          id: '2',
          type: 'question',
          text: 'מהי בירת צרפת?',
          options: ['לונדון', 'ברלין', 'פריז', 'רומא'],
          correct: 2,
          category: 'גאוגרפיה',
        },
        {
          id: '3',
          type: 'question',
          text: 'מי צייר את המונה ליזה?',
          options: ['וינסנט ואן גוך', 'פבלו פיקאסו', 'לאונרדו דה וינצ\'י', 'מיכלאנג\'לו'],
          correct: 2,
          category: 'אמנות',
        },
        {
          id: '4',
          type: 'question',
          text: 'מהו היסוד הכימי בעל הסימול O?',
          options: ['זהב', 'חמצן', 'ברזל', 'פחמן'],
          correct: 1,
          category: 'מדע',
        },
        {
          id: '5',
          type: 'question',
          text: 'באיזו שנה הוקמה מדינת ישראל?',
          options: ['1945', '1948', '1950', '1967'],
          correct: 1,
          category: 'היסטוריה',
        },
        {
          id: '6',
          type: 'question',
          text: 'איזה בעל חיים הוא המהיר ביותר ביבשה?',
          options: ['אריה', 'צבי', 'ברדלס (צ\'יטה)', 'סוס'],
          correct: 2,
          category: 'טבע',
        }
      ]);
    }
  }, []);

  const resetAllData = () => {
    if (confirm('האם אתה בטוח? פעולה זו תמחק את כל השאלות וההגדרות!')) {
      localStorage.removeItem('trivia_questions');
      localStorage.removeItem('megamoach_custom_sounds');
      setCustomSoundNames({});
      setTimeLimit(15);
      setMaxQuestions(10);
      setQuestions([]);
      alert('כל הנתונים אופסו בהצלחה!');
    }
  };

  const handleCustomSoundUpload = (soundType: 'correct' | 'wrong' | 'game_start', file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setCustomSound(soundType, dataUrl);
      setCustomSoundNames(prev => ({ ...prev, [soundType]: file.name }));
    };
    reader.readAsDataURL(file);
  };

  const saveQuestions = () => {
    localStorage.setItem('trivia_questions', JSON.stringify(questions));
    alert('השאלות נשמרו בהצלחה!');
  };

  const exportQuestions = () => {
    const dataStr = JSON.stringify(questions, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = 'trivia_questions.json';
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const downloadFullSystem = async () => {
    const zip = new JSZip();
    
    // 1. Questions JSON
    zip.file("questions.json", JSON.stringify(questions, null, 2));
    
    // 2. Deployment Guide
    const readme = `
# מגה מוח - מדריך התקנה ושימוש (Mega Brain Deployment Guide)

## איך להפעיל את המערכת אצלך?

1. **שרת (Server)**: המערכת דורשת שרת Node.js כדי להפעיל את ה-WebSockets (לסנכרון בזמן אמת) ואת החיבור לטלפון.
2. **מספר טלפון (Twilio)**:
   - הירשם ל-Twilio (https://www.twilio.com).
   - רכוש מספר טלפון מקומי.
   - הגדר את ה-Webhook של ה-Voice לכתובת השרת שלך: https://your-server.com/api/twilio/voice
3. **העלאת קבצים**: וודא שכל התמונות והסרטונים שקישרת נמצאים בכתובות נגישות באינטרנט.

## קבצים מצורפים:
- questions.json: כל השאלות שיצרת.
- standalone.html: גרסה להרצה מקומית (ללא סנכרון טלפוני).
`;
    zip.file("README_HEBREW.txt", readme);

    // 3. Standalone HTML (Playable Game)
    const filteredQuestions = questions
      .filter(q => selectedCategory === 'all' || q.category === selectedCategory)
      .sort(() => Math.random() - 0.5)
      .slice(0, maxQuestions);

    const standaloneHtml = `
<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>מגה מוח - משחק מקומי</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        body { background: #020617; color: white; font-family: sans-serif; overflow-x: hidden; }
    </style>
</head>
<body class="min-h-screen flex flex-col">
    <div id="app" class="flex-grow flex flex-col p-8"></div>

    <script>
        const questions = ${JSON.stringify(filteredQuestions)};
        const timeLimit = ${timeLimit};
        let currentIndex = 0;
        let state = 'lobby'; // lobby, question, reveal, media, end
        let timeLeft = timeLimit;
        let timer = null;
        
        const app = document.getElementById('app');
        
        function render() {
            if (state === 'lobby') {
                app.innerHTML = \`
                    <div class="flex-grow flex flex-col items-center justify-center text-center">
                        <h1 class="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 mb-8">מגה מוח</h1>
                        <p class="text-2xl text-slate-400 mb-12">מוכנים להתחיל?</p>
                        <button onclick="startGame()" class="bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-3xl font-black px-12 py-6 rounded-full shadow-[0_0_30px_rgba(6,182,212,0.5)] hover:scale-105 transition-transform">
                            התחל משחק!
                        </button>
                    </div>
                \`;
            } else if (state === 'media') {
                const q = questions[currentIndex];
                const isVideo = q.mediaUrl && q.mediaUrl.toLowerCase().endsWith('.mp4');
                const isAudio = q.mediaUrl && (q.mediaUrl.toLowerCase().endsWith('.mp3') || q.mediaUrl.toLowerCase().endsWith('.wav'));
                
                app.innerHTML = \`
                    <div class="flex-grow flex flex-col items-center justify-center max-w-6xl mx-auto w-full text-center">
                        <h2 class="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-500 mb-12 drop-shadow-lg">\${q.mediaTitle || ''}</h2>
                        <div class="relative shadow-2xl rounded-[2.5rem] inline-block max-w-full overflow-hidden border-4 border-slate-800 bg-slate-900">
                            \${isVideo ? \`<video src="\${q.mediaUrl}" autoPlay loop class="w-full object-cover max-h-[60vh]"></video>\` : 
                              isAudio ? \`<audio src="\${q.mediaUrl}" autoPlay controls class="w-full max-w-md m-10"></audio>\` : 
                              \`<img src="\${q.mediaUrl}" class="w-full object-cover max-h-[60vh]" />\`}
                        </div>
                        <button onclick="nextStep()" class="mt-12 bg-white text-black text-2xl font-black px-12 py-4 rounded-full hover:bg-cyan-400 hover:text-white transition-all">
                            המשך לשאלה הבאה
                        </button>
                    </div>
                \`;
            } else if (state === 'question' || state === 'reveal') {
                const q = questions[currentIndex];
                const colors = ['from-rose-600 to-red-700', 'from-blue-600 to-indigo-700', 'from-amber-500 to-orange-600', 'from-emerald-500 to-green-700'];
                
                let optionsHtml = '';
                if (q.options) {
                    q.options.forEach((opt, i) => {
                        let extraClass = '';
                        if (state === 'reveal') {
                            if (i === q.correct) {
                                extraClass = 'ring-8 ring-emerald-400 scale-105 z-10';
                            } else {
                                extraClass = 'opacity-30 grayscale';
                            }
                        }
                        optionsHtml += \`
                            <div class="relative bg-gradient-to-br \${colors[i%4]} text-white text-4xl font-black p-12 rounded-[2rem] border-2 border-white/20 text-center shadow-xl transition-all duration-500 \${extraClass}">
                                <div class="absolute top-4 right-6 text-white/30 text-6xl font-black">\${i + 1}</div>
                                \${opt}
                            </div>
                        \`;
                    });
                }

                let mediaHtml = '';
                if (q.questionFormat === 'image' && q.mediaUrl) {
                    mediaHtml = \`<img src="\${q.mediaUrl}" class="max-h-64 rounded-2xl border-4 border-slate-800 shadow-xl mb-6 mx-auto" />\`;
                } else if (q.questionFormat === 'audio' && q.mediaUrl) {
                    mediaHtml = \`<audio src="\${q.mediaUrl}" autoPlay controls class="w-full max-w-md mb-6 mx-auto"></audio>\`;
                }

                app.innerHTML = \`
                    <div class="flex justify-between items-center mb-12">
                        <div class="text-5xl font-black text-cyan-400 bg-slate-900 px-8 py-4 rounded-3xl border-2 border-cyan-500/50 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                            \${state === 'reveal' ? 'זמן עבר' : timeLeft}
                        </div>
                        <div class="text-3xl font-bold text-slate-400">שאלה \${currentIndex + 1} מתוך \${questions.length}</div>
                    </div>
                    <div class="flex-grow flex flex-col items-center justify-center max-w-6xl mx-auto w-full">
                        <div class="relative bg-slate-900/90 backdrop-blur-2xl p-16 rounded-[3rem] border border-white/10 shadow-2xl text-center w-full mb-16">
                            <h2 class="text-5xl md:text-7xl font-black text-white leading-tight mb-6">\${q.text}</h2>
                            \${mediaHtml}
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                            \${optionsHtml}
                        </div>
                        \${state === 'reveal' ? \`
                            <button onclick="nextStep()" class="mt-12 bg-white text-black text-2xl font-black px-12 py-4 rounded-full hover:bg-cyan-400 hover:text-white transition-all">
                                המשך
                            </button>
                        \` : \`
                            <button onclick="revealAnswer()" class="mt-12 bg-slate-800 text-white text-xl font-bold px-8 py-3 rounded-full hover:bg-slate-700 transition-all">
                                חשוף תשובה
                            </button>
                        \`}
                    </div>
                \`;
            } else if (state === 'end') {
                app.innerHTML = \`
                    <div class="flex-grow flex flex-col items-center justify-center text-center">
                        <h1 class="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-500 mb-8">כל הכבוד!</h1>
                        <p class="text-3xl text-slate-300 mb-12">סיימתם את כל השאלות.</p>
                        <button onclick="location.reload()" class="bg-slate-800 text-white text-2xl font-bold px-8 py-4 rounded-full hover:bg-slate-700 transition-all">
                            התחל מחדש
                        </button>
                    </div>
                \`;
            }
        }

        function startGame() {
            if (questions.length === 0) {
                alert('אין שאלות במשחק!');
                return;
            }
            currentIndex = 0;
            loadCurrentStep();
        }

        function loadCurrentStep() {
            const q = questions[currentIndex];
            if (q.type === 'media') {
                state = 'media';
                render();
            } else {
                state = 'question';
                timeLeft = timeLimit;
                render();
                clearInterval(timer);
                timer = setInterval(() => {
                    timeLeft--;
                    if (timeLeft <= 0) {
                        clearInterval(timer);
                        revealAnswer();
                    } else {
                        render();
                    }
                }, 1000);
            }
        }

        function revealAnswer() {
            clearInterval(timer);
            state = 'reveal';
            render();
        }

        function nextStep() {
            currentIndex++;
            if (currentIndex >= questions.length) {
                state = 'end';
                render();
            } else {
                loadCurrentStep();
            }
        }

        render();
    </script>
</body>
</html>`;
    zip.file("standalone.html", standaloneHtml);

    const content = await zip.generateAsync({type:"blob"});
    const url = window.URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download = "MegaBrain_System_Package.zip";
    link.click();
  };

  const addQuestion = () => {
    setQuestions([...questions, {
      id: Date.now().toString(),
      type: 'question',
      questionFormat: 'text',
      text: 'שאלה חדשה',
      options: ['תשובה 1', 'תשובה 2', 'תשובה 3', 'תשובה 4'],
      correct: 0,
      category: '',
    }]);
  };

  const addMedia = () => {
    setQuestions([...questions, {
      id: Date.now().toString(),
      type: 'media',
      mediaTitle: 'שקופית חדשה',
      mediaUrl: '',
      category: '',
    }]);
  };

  const updateQuestion = (id: string, field: keyof Question, value: any) => {
    setQuestions(questions.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  const updateOption = (id: string, index: number, value: string) => {
    setQuestions(questions.map(q => {
      if (q.id === id && q.options) {
        const newOptions = [...q.options];
        newOptions[index] = value;
        return { ...q, options: newOptions };
      }
      return q;
    }));
  };

  const deleteQuestion = (id: string) => {
    if (confirm('למחוק פריט זה?')) {
      setQuestions(questions.filter(q => q.id !== id));
    }
  };

  const generateAIQuestion = async () => {
    if (!aiTopic) return alert('נא להזין נושא לשאלה');
    setIsGenerating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `צור שאלת טריוויה אחת בלבד בעברית בנושא "${aiTopic}".
      החזר אך ורק מבנה JSON תקין (ללא תוספות טקסט מסביב) בפורמט הבא:
      {
          "text": "השאלה",
          "options": ["תשובה 1", "תשובה 2", "תשובה 3", "תשובה 4"],
          "correct": 0
      }`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const data = JSON.parse(response.text || '{}');
      setQuestions([...questions, {
        id: Date.now().toString(),
        type: 'question',
        text: data.text,
        options: data.options,
        correct: data.correct,
        category: aiTopic,
      }]);
      setAiTopic('');
    } catch (error) {
      console.error(error);
      alert('אירעה שגיאה ביצירת השאלה. ודא שמפתח ה-API מוגדר.');
    } finally {
      setIsGenerating(false);
    }
  };

  const generateFromNotebookLM = async () => {
    if (!notebookLmText.trim()) return alert('אנא הדבק טקסט מ-NotebookLM');
    setIsGenerating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `נתח את הטקסט הבא וצור 5 שאלות טריוויה מגוונות המבוססות עליו.
      החזר אך ורק מבנה JSON תקין (מערך של אובייקטים) בפורמט הבא:
      [
        {
          "text": "השאלה",
          "options": ["תשובה 1", "תשובה 2", "תשובה 3", "תשובה 4"],
          "correct": 0
        }
      ]
      
      הטקסט לניתוח:
      ${notebookLmText}`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const questionsData = JSON.parse(response.text || '[]');

      const newQuestions = questionsData.map((q: any) => ({
        id: Date.now().toString() + Math.random(),
        type: 'question',
        questionFormat: 'text',
        text: q.text,
        options: q.options,
        correct: q.correct,
        category: 'NotebookLM',
      }));

      setQuestions([...questions, ...newQuestions]);
      setNotebookLmText('');
      alert(`נוצרו ${newQuestions.length} שאלות בהצלחה!`);
    } catch (error: any) {
      console.error(error);
      alert(error.message || 'אירעה שגיאה ביצירת השאלות');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFileUpload = async (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/upload-extract', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('שגיאה בהעלאת הקובץ');
      const { text } = await response.json();

      if (!text) throw new Error('לא נמצא טקסט בקובץ');

      // Now call Gemini to generate multiple questions from this text
      setIsGenerating(true);
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `נתח את הטקסט הבא וצור 5 שאלות טריוויה מגוונות המבוססות עליו.
      החזר אך ורק מבנה JSON תקין (מערך של אובייקטים) בפורמט הבא:
      [
        {
          "text": "השאלה",
          "options": ["תשובה 1", "תשובה 2", "תשובה 3", "תשובה 4"],
          "correct": 0
        }
      ]
      
      הטקסט לניתוח:
      ${text}`;

      const aiResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const questionsData = JSON.parse(aiResponse.text || '[]');

      const newQuestions = questionsData.map((q: any) => ({
        id: Date.now().toString() + Math.random(),
        type: 'question',
        text: q.text,
        options: q.options,
        correct: q.correct,
        category: file.name.split('.')[0],
      }));

      setQuestions([...questions, ...newQuestions]);
      alert(`נוצרו ${newQuestions.length} שאלות מהקובץ!`);
    } catch (error: any) {
      console.error(error);
      alert(error.message || 'אירעה שגיאה בעיבוד הקובץ');
    } finally {
      setIsUploading(false);
      setIsGenerating(false);
      if (e.target) e.target.value = '';
    }
  };

  const startGame = async () => {
    try {
      let filteredQuestions = questions.filter(q => selectedCategory === 'all' || q.category === selectedCategory);
      
      // Shuffle and limit questions
      filteredQuestions = filteredQuestions
        .sort(() => Math.random() - 0.5)
        .slice(0, maxQuestions);

      const response = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          questions: filteredQuestions,
          timeLimit: timeLimit
        }),
      });
      const data = await response.json();
      navigate(`/host/${data.pin}`);
    } catch (error) {
      console.error(error);
      alert('שגיאה ביצירת משחק');
    }
  };

  const renderQuestion = (item: Question, index: number, isDraggable: boolean) => (
    <>
      <button onClick={() => deleteQuestion(item.id)} className="absolute top-4 left-4 text-red-500 hover:text-red-400 bg-red-500/10 p-2 rounded-lg transition-colors z-10">
        <Trash className="w-5 h-5" />
      </button>
      
      {item.type === 'question' ? (
        <>
          <div className="flex items-center justify-between mb-6">
            <div className="text-cyan-400 font-black text-xl flex items-center gap-3">
              {isDraggable && <GripVertical className="w-6 h-6 cursor-grab text-slate-500 hover:text-white active:cursor-grabbing" />}
              <Rocket className="w-6 h-6" /> שאלה {index + 1}
            </div>
            <div className="flex gap-2 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700">
              <button 
                onClick={() => updateQuestion(item.id, 'questionFormat', 'text')}
                className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${(!item.questionFormat || item.questionFormat === 'text') ? 'bg-cyan-600 text-white shadow-lg scale-105' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
              ><Type className="w-4 h-4" /> טקסט</button>
              <button 
                onClick={() => updateQuestion(item.id, 'questionFormat', 'image')}
                className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${item.questionFormat === 'image' ? 'bg-cyan-600 text-white shadow-lg scale-105' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
              ><ImageIcon className="w-4 h-4" /> תמונה</button>
              <button 
                onClick={() => updateQuestion(item.id, 'questionFormat', 'audio')}
                className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${item.questionFormat === 'audio' ? 'bg-cyan-600 text-white shadow-lg scale-105' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
              ><Music className="w-4 h-4" /> שמע</button>
            </div>
          </div>
          
          <div className="space-y-5">
            <div>
              <label className="text-sm font-bold text-cyan-300 block mb-2">תוכן השאלה</label>
              <input
                type="text"
                value={item.text}
                onChange={(e) => updateQuestion(item.id, 'text', e.target.value)}
                className="w-full bg-slate-950/50 border-2 border-slate-700 text-2xl text-white p-4 rounded-xl focus:outline-none focus:border-cyan-400 transition-colors"
                placeholder="הקלד את השאלה כאן..."
              />
            </div>
            
            {item.questionFormat === 'image' && (
              <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-700">
                <label className="text-sm font-bold text-cyan-300 flex items-center gap-2 mb-2"><ImageIcon className="w-4 h-4"/> קישור לתמונה</label>
                <input
                  type="text"
                  value={item.mediaUrl || ''}
                  onChange={(e) => updateQuestion(item.id, 'mediaUrl', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 text-white p-3 rounded-lg focus:outline-none focus:border-cyan-400"
                  placeholder="https://example.com/image.jpg"
                />
              </div>
            )}

            {item.questionFormat === 'audio' && (
              <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-700">
                <label className="text-sm font-bold text-cyan-300 flex items-center gap-2 mb-2"><Music className="w-4 h-4"/> קישור לקובץ שמע</label>
                <input
                  type="text"
                  value={item.mediaUrl || ''}
                  onChange={(e) => updateQuestion(item.id, 'mediaUrl', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 text-white p-3 rounded-lg focus:outline-none focus:border-cyan-400"
                  placeholder="https://example.com/audio.mp3"
                />
              </div>
            )}

            <div>
              <label className="text-sm font-bold text-cyan-300 block mb-3">תשובות אפשריות (סמן את הנכונה)</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {item.options?.map((opt, i) => (
                  <div key={i} className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${item.correct === i ? 'bg-emerald-900/30 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)]' : 'bg-slate-800 border-slate-700 hover:border-slate-500'}`}>
                    <div className="relative flex items-center justify-center">
                      <input
                        type="radio"
                        name={`correct_${item.id}`}
                        checked={item.correct === i}
                        onChange={() => updateQuestion(item.id, 'correct', i)}
                        className="w-6 h-6 appearance-none rounded-full border-2 border-slate-500 checked:border-emerald-400 checked:bg-emerald-400 transition-all cursor-pointer"
                      />
                      {item.correct === i && <div className="absolute w-2 h-2 bg-slate-900 rounded-full pointer-events-none"></div>}
                    </div>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => updateOption(item.id, i, e.target.value)}
                      className={`bg-transparent w-full focus:outline-none text-lg ${item.correct === i ? 'text-emerald-300 font-bold' : 'text-white'}`}
                      placeholder={`תשובה ${i + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-bold text-cyan-300 block mb-2">קטגוריה</label>
              <input
                type="text"
                value={item.category || ''}
                onChange={(e) => updateQuestion(item.id, 'category', e.target.value)}
                className="w-full md:w-1/3 bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:border-cyan-500"
                placeholder="למשל: היסטוריה, מדע..."
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="text-pink-400 font-black text-xl flex items-center gap-3 mb-6">
            {isDraggable && <GripVertical className="w-6 h-6 cursor-grab text-slate-500 hover:text-white active:cursor-grabbing" />}
            <Video className="w-6 h-6" /> שקופית מדיה {index + 1}
          </div>
          
          <div className="space-y-5">
            <div>
              <label className="text-sm font-bold text-pink-300 block mb-2">כותרת השקופית</label>
              <input
                type="text"
                value={item.mediaTitle || ''}
                onChange={(e) => updateQuestion(item.id, 'mediaTitle', e.target.value)}
                className="w-full bg-slate-950/50 border-2 border-slate-700 text-2xl text-white p-4 rounded-xl focus:outline-none focus:border-pink-400 transition-colors"
                placeholder="הקלד כותרת כאן..."
              />
            </div>
            
            <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-700">
              <label className="text-sm font-bold text-pink-300 block mb-2">קישור למדיה (תמונה / וידאו / שמע)</label>
              <input
                type="text"
                value={item.mediaUrl || ''}
                onChange={(e) => updateQuestion(item.id, 'mediaUrl', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 text-white p-3 rounded-lg focus:outline-none focus:border-pink-400"
                placeholder="https://example.com/media.mp4"
              />
            </div>

            <div>
              <label className="text-sm font-bold text-pink-300 block mb-2">קטגוריה</label>
              <input
                type="text"
                value={item.category || ''}
                onChange={(e) => updateQuestion(item.id, 'category', e.target.value)}
                className="w-full md:w-1/3 bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:border-pink-500"
                placeholder="למשל: היסטוריה, מדע..."
              />
            </div>
          </div>
        </>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 pb-24" dir="rtl">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-8 bg-slate-900/80 p-6 rounded-2xl border border-slate-700 shadow-xl">
          <div>
            <h1 className="text-4xl font-black text-cyan-400 mb-2 flex items-center gap-3">
              <Rocket className="w-10 h-10" />
              עמדת פיקוד - עריכה
            </h1>
            <p className="text-slate-400">הכן את השאלות והמדיה למשחק שלך.</p>
          </div>
          <div className="flex gap-4">
            <button onClick={() => setShowTutorial(true)} className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-3 rounded-xl font-bold flex items-center gap-2">
              <Info className="w-5 h-5" />
              הדרכה
            </button>
            <button onClick={saveQuestions} className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.4)]">
              <Save className="w-5 h-5" />
              שמור שאלות
            </button>
            <button onClick={resetAllData} className="bg-red-700 hover:bg-red-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-[0_0_20px_rgba(220,38,38,0.4)]">
              <RotateCcw className="w-5 h-5" />
              איפוס הכל
            </button>
            <button onClick={exportQuestions} className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-[0_0_20px_rgba(37,99,235,0.4)]">
              <Download className="w-5 h-5" />
              ייצא שאלות
            </button>
            <button onClick={downloadFullSystem} className="bg-purple-600 hover:bg-purple-500 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-[0_0_20px_rgba(147,51,234,0.4)]">
              <Package className="w-5 h-5" />
              הורד חבילת מערכת מלאה
            </button>
          </div>
        </div>

        {showTutorial && (
          <div className="bg-blue-900/30 p-6 rounded-2xl border border-blue-500/50 mb-8">
            <h3 className="text-xl font-bold text-blue-300 mb-3 flex items-center gap-2">
              <Info className="w-6 h-6" /> הדרכה וירטואלית
            </h3>
            <ul className="list-disc list-inside space-y-2 text-slate-300">
              <li>הוסף שאלות ידנית על ידי לחיצה על "הוסף שאלה ריקה".</li>
              <li>הוסף שקופיות מדיה (תמונות/סרטונים) על ידי לחיצה על "הוסף שקופית מדיה".</li>
              <li>השתמש בבינה מלאכותית ליצירת שאלות אוטומטיות על ידי הזנת נושא ולחיצה על "צור שאלה".</li>
              <li>לאחר סיום הכנת השאלות, לחץ על "הפעל לוח בקרה" כדי להתחיל את המשחק.</li>
              <li>הצג את מסך המחשב (או המקרן) למשתתפים. הם יראו הוראות התחברות.</li>
              <li>המשתתפים יכולים להתחבר דרך האתר או על ידי חיוג למספר הטלפון שיופיע.</li>
            </ul>
            <button onClick={() => setShowTutorial(false)} className="mt-4 bg-blue-800 text-white px-4 py-2 rounded">הבנתי, סגור</button>
          </div>
        )}

        {/* AI Generator */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-indigo-900/30 p-6 rounded-2xl border border-indigo-500/50 flex flex-col">
            <h3 className="text-xl font-bold text-indigo-300 mb-3 flex items-center gap-2">
              <Bot className="w-6 h-6" /> יצירה לפי נושא
            </h3>
            <p className="text-sm text-slate-400 mb-4 flex-grow">הזן נושא כללי והבינה המלאכותית תייצר עבורך שאלה.</p>
            <div className="flex flex-col gap-3">
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                className="w-full bg-slate-800 p-3 rounded text-white border border-slate-700 focus:border-indigo-500 focus:outline-none"
                placeholder="למשל: 'היסטוריה'"
              />
              <button
                onClick={generateAIQuestion}
                disabled={isGenerating}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGenerating ? 'מייצר...' : 'צור שאלה'}
              </button>
            </div>
          </div>

          <div className="bg-emerald-900/30 p-6 rounded-2xl border border-emerald-500/50 flex flex-col">
            <h3 className="text-xl font-bold text-emerald-300 mb-3 flex items-center gap-2">
              <BookOpen className="w-6 h-6" /> הדבקה מ-NotebookLM
            </h3>
            <p className="text-sm text-slate-400 mb-4 flex-grow">הדבק סיכום או טקסט מ-NotebookLM ליצירת 5 שאלות אוטומטיות.</p>
            <div className="flex flex-col gap-3">
              <textarea
                value={notebookLmText}
                onChange={(e) => setNotebookLmText(e.target.value)}
                className="w-full bg-slate-800 p-3 rounded text-white border border-slate-700 focus:border-emerald-500 focus:outline-none resize-none h-12"
                placeholder="הדבק טקסט כאן..."
              />
              <button
                onClick={generateFromNotebookLM}
                disabled={isGenerating || !notebookLmText.trim()}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGenerating ? 'מייצר...' : 'צור שאלות מטקסט'}
              </button>
            </div>
          </div>

          <div className="bg-purple-900/30 p-6 rounded-2xl border border-purple-500/50 flex flex-col">
            <h3 className="text-xl font-bold text-purple-300 mb-3 flex items-center gap-2">
              <FileUp className="w-6 h-6" /> ניתוח קבצים
            </h3>
            <p className="text-sm text-slate-400 mb-4 flex-grow">העלה קובץ (PDF/Word/TXT) כדי ליצור 5 שאלות מהתוכן שלו.</p>
            <div className="relative mt-auto">
              <input
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={handleFileUpload}
                disabled={isUploading || isGenerating}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className={`w-full flex items-center justify-center gap-3 bg-purple-600 hover:bg-purple-500 text-white px-6 py-3 rounded-xl font-bold cursor-pointer transition-colors ${isUploading || isGenerating ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isUploading ? (
                  <>מעלה ומנתח...</>
                ) : isGenerating ? (
                  <>מייצר שאלות...</>
                ) : (
                  <>
                    <FileUp className="w-5 h-5" /> העלה קובץ לניתוח
                  </>
                )}
              </label>
            </div>
          </div>
        </div>

        {/* Custom Sounds */}
        <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-700 mb-8">
          <h3 className="text-xl font-bold text-slate-300 mb-4 flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-cyan-400" /> צלילים מותאמים אישית
          </h3>
          <p className="text-sm text-slate-400 mb-5">העלה קבצי שמע (MP3/WAV) לאירועי המשחק. אם לא הועלה קובץ, יושמע הצליל הברירת מחדל.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['correct', 'wrong', 'game_start'] as const).map((soundType) => {
              const labels: Record<string, string> = { correct: 'תשובה נכונה ✅', wrong: 'תשובה שגויה ❌', game_start: 'התחלת שאלה 🚀' };
              return (
                <div key={soundType} className="bg-slate-800/80 p-4 rounded-xl border border-slate-700">
                  <p className="text-sm font-bold text-cyan-300 mb-2">{labels[soundType]}</p>
                  <label className="flex items-center gap-2 cursor-pointer bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">
                    <Music className="w-4 h-4" />
                    {customSoundNames[soundType] ? customSoundNames[soundType] : 'בחר קובץ'}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleCustomSoundUpload(soundType, file);
                      }}
                    />
                  </label>
                  {customSoundNames[soundType] && (
                    <p className="text-xs text-emerald-400 mt-1">✓ הועלה בהצלחה</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Deployment Info */}
        <div className="bg-slate-900/50 p-8 rounded-[2rem] border border-white/5 mb-12" dir="rtl">
          <h3 className="text-2xl font-black text-white mb-6 flex items-center gap-3">
            <Info className="w-8 h-8 text-cyan-400" />
            איך להפעיל את המערכת עם מספר טלפון אמיתי?
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <div className="w-10 h-10 bg-cyan-500/20 rounded-full flex items-center justify-center text-cyan-400 font-bold">1</div>
              <h4 className="font-bold text-lg">חשבון Twilio</h4>
              <p className="text-slate-400 text-sm">פתחו חשבון ב-Twilio ורכשו מספר טלפון (מומלץ מספר ישראלי אם זמין, או מספר אמריקאי לבדיקות).</p>
            </div>
            <div className="space-y-3">
              <div className="w-10 h-10 bg-cyan-500/20 rounded-full flex items-center justify-center text-cyan-400 font-bold">2</div>
              <h4 className="font-bold text-lg">הגדרת Webhook</h4>
              <p className="text-slate-400 text-sm">בהגדרות המספר ב-Twilio, תחת "Voice & Fax", הגדירו את ה-URL של ה-Webhook לכתובת השרת שלכם בתוספת: <code className="bg-black px-2 py-1 rounded text-cyan-300">/api/twilio/voice</code></p>
            </div>
            <div className="space-y-3">
              <div className="w-10 h-10 bg-cyan-500/20 rounded-full flex items-center justify-center text-cyan-400 font-bold">3</div>
              <h4 className="font-bold text-lg">העלאה לשרת</h4>
              <p className="text-slate-400 text-sm">העלו את הקוד לשרת (כמו Render או Railway). המערכת תזהה אוטומטית שיחות נכנסות ותחבר אותן למשחק הפעיל לפי ה-PIN.</p>
            </div>
          </div>
        </div>

        <div className="flex gap-4 mb-8">
          <button onClick={addQuestion} className="bg-cyan-900/50 text-cyan-300 border border-cyan-700 px-4 py-2 rounded font-bold hover:bg-cyan-800/50 flex items-center gap-2">
            <Plus className="w-4 h-4" /> הוסף שאלה ריקה
          </button>
          <button onClick={addMedia} className="bg-pink-900/50 text-pink-300 border border-pink-700 px-4 py-2 rounded font-bold hover:bg-pink-800/50 flex items-center gap-2">
            <ImageIcon className="w-4 h-4" /> הוסף שקופית מדיה
          </button>
        </div>

        {/* Category Filter & Settings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-700">
            <h3 className="text-xl font-bold text-slate-300 mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5" /> הגדרות משחק
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-slate-400 block mb-1">זמן לשאלה (שניות)</label>
                <input
                  type="number"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(parseInt(e.target.value) || 5)}
                  min="5"
                  max="60"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="text-sm text-slate-400 block mb-1">מספר שאלות מקסימלי</label>
                <input
                  type="number"
                  value={maxQuestions}
                  onChange={(e) => setMaxQuestions(parseInt(e.target.value) || 1)}
                  min="1"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-700">
            <h3 className="text-xl font-bold text-slate-300 mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5" /> סינון קטגוריות
            </h3>
            <div className="flex items-center gap-4">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full bg-slate-800 text-white border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-cyan-500"
              >
                <option value="all">כל הקטגוריות</option>
                {Array.from(new Set(questions.map(q => q.category).filter(Boolean))).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {selectedCategory === 'all' ? (
            <Reorder.Group axis="y" values={questions} onReorder={setQuestions} className="space-y-6">
              {questions.map((item, index) => (
                <Reorder.Item 
                  key={item.id} 
                  value={item} 
                  className={`bg-slate-900/80 p-6 rounded-2xl border-2 ${item.type === 'question' ? 'border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'border-pink-500/50 shadow-[0_0_15px_rgba(236,72,153,0.1)]'} relative group transition-all`}
                >
                  {renderQuestion(item, index, true)}
                </Reorder.Item>
              ))}
            </Reorder.Group>
          ) : (
            <div className="space-y-6">
              {questions.filter(q => q.category === selectedCategory).map((item, index) => (
                <div 
                  key={item.id} 
                  className={`bg-slate-900/80 p-6 rounded-2xl border-2 ${item.type === 'question' ? 'border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'border-pink-500/50 shadow-[0_0_15px_rgba(236,72,153,0.1)]'} relative group transition-all`}
                >
                  {renderQuestion(item, index, false)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-12 text-center">
          <button onClick={startGame} className="text-3xl font-black text-white bg-gradient-to-r from-cyan-500 to-blue-600 px-12 py-4 rounded-full shadow-[0_0_30px_rgba(6,182,212,0.5)] hover:scale-105 transition-transform flex items-center justify-center gap-3 mx-auto">
            הפעל לוח בקרה (לקהל) <Play className="w-8 h-8" />
          </button>
        </div>
      </div>
    </div>
  );
}
