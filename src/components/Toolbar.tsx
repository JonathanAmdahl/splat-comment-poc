'use client';

import { MessageCircle, Move, Upload, Trash2 } from 'lucide-react';
import { ViewerMode } from '@/types';

interface ToolbarProps {
  mode: ViewerMode;
  onModeChange: (mode: ViewerMode) => void;
  onUpload: () => void;
  hasFile: boolean;
  commentCount: number;
  onClearComments: () => void;
}

export default function Toolbar({
  mode,
  onModeChange,
  onUpload,
  hasFile,
  commentCount,
  onClearComments,
}: ToolbarProps) {
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-zinc-900/90 backdrop-blur rounded-lg px-3 py-2 border border-zinc-700">
      <button
        onClick={onUpload}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm hover:bg-zinc-700 transition-colors text-zinc-300"
      >
        <Upload size={16} />
        Upload .splat
      </button>

      {hasFile && (
        <>
          <div className="w-px h-6 bg-zinc-700" />

          <button
            onClick={() => onModeChange('orbit')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm transition-colors ${
              mode === 'orbit'
                ? 'bg-blue-600 text-white'
                : 'hover:bg-zinc-700 text-zinc-300'
            }`}
          >
            <Move size={16} />
            Orbit
          </button>

          <button
            onClick={() => onModeChange('comment')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm transition-colors ${
              mode === 'comment'
                ? 'bg-orange-600 text-white'
                : 'hover:bg-zinc-700 text-zinc-300'
            }`}
          >
            <MessageCircle size={16} />
            Comment
          </button>

          {commentCount > 0 && (
            <>
              <div className="w-px h-6 bg-zinc-700" />
              <span className="text-xs text-zinc-400">{commentCount}</span>
              <button
                onClick={onClearComments}
                className="p-1.5 rounded hover:bg-zinc-700 text-zinc-400 hover:text-red-400 transition-colors"
                title="Clear all comments"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
