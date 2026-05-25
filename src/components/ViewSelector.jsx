import React from 'react';

export default function ViewSelector({ currentView, onViewChange }) {
  const views = [
    { 
      id: 'perspective', 
      label: '3D', 
      fullName: 'Perspectiva',
      icon: (
        <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
        </svg>
      )
    },
    { 
      id: 'top', 
      label: 'SUP', 
      fullName: 'Superior (Top)',
      icon: (
        <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    },
    { 
      id: 'front', 
      label: 'FRT', 
      fullName: 'Frontal (Front)',
      icon: (
        <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      )
    },
    { 
      id: 'right', 
      label: 'LAT', 
      fullName: 'Lateral (Right)',
      icon: (
        <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      )
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-2 bg-[#1b1c1f] p-2 border border-[#2c2e31] rounded-2xl shadow-2xl w-full font-exo">
      {views.map((view) => {
        const isActive = currentView === view.id;
        return (
          <button
            key={view.id}
            onClick={() => onViewChange(view.id)}
            title={view.fullName}
            className={`w-full flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold select-none transition-all duration-150 ${
              isActive
                ? 'embossed-button-active text-white'
                : 'text-zinc-400 hover:text-white bg-[#2c2e31] border border-[#3f4247]/70 embossed-button'
            }`}
          >
            {view.icon}
            <span className="tracking-wider">{view.label}</span>
          </button>
        );
      })}
    </div>
  );
}
