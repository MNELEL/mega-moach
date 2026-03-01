import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Landing from './components/Landing';
import Admin from './components/Admin';
import GameHost from './components/GameHost';
import PlayerController from './components/PlayerController';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/host/:pin" element={<GameHost />} />
        <Route path="/play/:pin" element={<PlayerController />} />
      </Routes>
    </BrowserRouter>
  );
}
