import { create } from 'zustand';
import { Comment } from '@/types';

interface CommentStore {
  comments: Comment[];
  addComment: (comment: Comment) => void;
  removeComment: (id: string) => void;
  hoveredCommentId: string | null;
  setHoveredComment: (id: string | null) => void;
}

export const useCommentStore = create<CommentStore>((set) => ({
  comments: [],
  addComment: (comment) =>
    set((state) => ({ comments: [...state.comments, comment] })),
  removeComment: (id) =>
    set((state) => ({ comments: state.comments.filter((c) => c.id !== id) })),
  hoveredCommentId: null,
  setHoveredComment: (id) => set({ hoveredCommentId: id }),
}));
