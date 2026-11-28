import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './lib/store';
import Shell from './components/Shell';
import Home from './pages/Home';
import Board from './pages/Board';
import Space from './pages/Space';
import Roster from './pages/Roster';
import Report from './pages/Report';

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/board" element={<Board />} />
            <Route path="/space" element={<Space />} />
            <Route path="/roster" element={<Roster />} />
            <Route path="/report" element={<Report />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
      </HashRouter>
    </StoreProvider>
  );
}
