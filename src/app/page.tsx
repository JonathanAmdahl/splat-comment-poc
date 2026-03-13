'use client';

import dynamic from 'next/dynamic';

const SplatViewer = dynamic(() => import('@/components/SplatViewer'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-screen bg-black text-white">
      Loading...
    </div>
  ),
});

export default function Home() {
  return <SplatViewer />;
}
