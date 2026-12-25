import React from 'react';
import { Outlet } from 'react-router';
import { Header } from './Header';
import { BottomNav } from './BottomNav';

export const AppShell: React.FC = () => {
  return (
    <div
      className="min-h-[100dvh] flex flex-col text-foreground"
      style={{ backgroundColor: 'var(--color-canvas-bg)' }}
    >
      <Header />
      <main
        className="flex-1 mx-auto w-full max-w-[1440px] min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 pb-[calc(5.5rem_+_env(safe-area-inset-bottom))] lg:pb-8"
      >
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
};
