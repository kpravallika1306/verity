import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, ShieldCheck, X } from 'lucide-react';

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const goToVerifySection = () => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/#verify-section');
      setTimeout(() => {
        document.getElementById('verify-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById('verify-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const goToHowItWorks = () => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/#how-it-works');
      setTimeout(() => {
        document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const navLinkClass = (path: string) =>
    `text-sm font-medium transition-colors ${
      location.pathname === path ? 'text-blue-600' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5 text-blue-400" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">VERITY</span>
            <span className="hidden text-xs font-medium text-blue-600 sm:block">
              Fact Verification
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <Link to="/" className={navLinkClass('/')}>
            Home
          </Link>
          <button
            type="button"
            onClick={goToHowItWorks}
            className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            How It Works
          </button>
          <Link to="/history" className={navLinkClass('/history')}>
            Analysis History
          </Link>
          <Link to="/about" className={navLinkClass('/about')}>
            About
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <button
            type="button"
            onClick={goToVerifySection}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.99]"
          >
            Verify News
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <Link to="/" onClick={() => setMobileOpen(false)} className={navLinkClass('/')}>
              Home
            </Link>
            <button
              type="button"
              onClick={goToHowItWorks}
              className="text-left text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              How It Works
            </button>
            <Link
              to="/history"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass('/history')}
            >
              Analysis History
            </Link>
            <Link
              to="/about"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass('/about')}
            >
              About
            </Link>
            <button
              type="button"
              onClick={goToVerifySection}
              className="mt-2 rounded-xl bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Verify News
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
