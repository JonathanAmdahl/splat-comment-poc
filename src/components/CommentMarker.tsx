'use client';

import { useState } from 'react';
import { Comment, ScreenPosition } from '@/types';
import { MessageCircle, X } from 'lucide-react';

interface CommentMarkerProps {
  comment: Comment;
  screenPos: ScreenPosition;
  onDelete: (id: string) => void;
}

export default function CommentMarker({
  comment,
  screenPos,
  onDelete,
}: CommentMarkerProps) {
  const [isHovered, setIsHovered] = useState(false);

  if (!screenPos.visible) return null;

  return (
    <div
      className="absolute pointer-events-auto"
      style={{
        left: screenPos.x,
        top: screenPos.y,
        transform: 'translate(-50%, -50%)',
        zIndex: isHovered ? 50 : 10,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative">
        <div
          className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-all ${
            isHovered
              ? 'bg-orange-500 scale-125'
              : 'bg-orange-500/80 scale-100'
          }`}
        >
          <MessageCircle size={14} className="text-white" />
        </div>

        {isHovered && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64">
            <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-3 shadow-xl">
              <div className="flex justify-between items-start gap-2">
                <p className="text-sm text-white whitespace-pre-wrap break-words">
                  {comment.text}
                </p>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(comment.id);
                  }}
                  className="shrink-0 p-0.5 rounded hover:bg-zinc-700 text-zinc-400 hover:text-red-400 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-xs text-zinc-500 mt-1.5">
                {comment.createdAt.toLocaleTimeString()}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
