import React from 'react';
import logoImg from '../assets/logo.png';

export default function Rhino3DVisualLogo({ className = "w-12 h-12", showText = false, layout = "horizontal" }) {
  const isVertical = layout === "vertical";
  
  return (
    <div className={`flex select-none items-center ${isVertical ? 'flex-col justify-center text-center space-y-3' : 'space-x-3'}`}>
      <img 
        src={logoImg} 
        alt="Rhino3DVisual Logo" 
        className={`${className} object-contain rounded-xl shadow-md`}
      />
      
      {showText && (
        <div className={`flex flex-col select-none ${isVertical ? 'items-center' : ''}`}>
          <div className="flex items-baseline font-exo leading-none">
            <span className={`${isVertical ? 'text-3xl' : 'text-sm'} font-black tracking-wide text-white`}>
              Rhino3d
            </span>
            <span className={`${isVertical ? 'text-3xl' : 'text-sm'} font-black tracking-wide text-[#007BFF] ml-1`}>
              Visual
            </span>
          </div>
          <span className={`${isVertical ? 'text-[10px] tracking-[0.24em] mt-2' : 'text-[8px] tracking-[0.18em] mt-1'} font-mono text-[#b0b7c3] uppercase font-bold`}>
            3D MODELING & VISUALIZATION
          </span>
        </div>
      )}
    </div>
  );
}
