import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { About } from './pages/About';
import { History } from './pages/History';
import { Home } from './pages/Home';
import { Results } from './pages/Results';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/results/:analysisId" element={<Results />} />
            <Route path="/history" element={<History />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          <div className="mx-auto max-w-7xl px-4">
            VERITY &mdash; &ldquo;Don&apos;t just read the news. Verify it.&rdquo; &bull; Built
            with React, FastAPI, Google Gemini, Google Fact Check API, GDELT &amp; MongoDB Atlas.
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
