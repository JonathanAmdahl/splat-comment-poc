'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import * as pc from 'playcanvas';
import { v4 as uuid } from 'uuid';
import { initializeApp } from '@/lib/playcanvas/engine';
import { loadSplatFile } from '@/lib/playcanvas/splat-loader';
import { createCamera } from '@/lib/playcanvas/camera-setup';
import { createWalkController } from '@/lib/playcanvas/walk-controller';
import { PickerManager } from '@/lib/playcanvas/picker-manager';
import { useCommentStore } from '@/stores/comment-store';
import { ViewerMode, ScreenPosition, Comment } from '@/types';
import Toolbar from './Toolbar';
import CommentMarker from './CommentMarker';
import CommentInput from './CommentInput';

export default function SplatViewer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const appRef = useRef<pc.AppBase | null>(null);
  const cameraRef = useRef<{
    entity: pc.Entity;
    state: { enabled: boolean };
    cleanup: () => void;
  } | null>(null);
  const walkRef = useRef<{
    state: { enabled: boolean; isSprinting: boolean };
    cleanup: () => void;
    enterWalkMode: () => void;
    exitWalkMode: () => void;
  } | null>(null);
  const pickerRef = useRef<PickerManager | null>(null);
  const splatRef = useRef<pc.Entity | null>(null);

  const [mode, setMode] = useState<ViewerMode>('orbit');
  const [hasFile, setHasFile] = useState(false);
  const [screenPositions, setScreenPositions] = useState<Map<string, ScreenPosition>>(new Map());
  const [pendingComment, setPendingComment] = useState<{
    worldPos: { x: number; y: number; z: number };
    screenPos: { x: number; y: number };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSprinting, setIsSprinting] = useState(false);

  const { comments, addComment, removeComment } = useCommentStore();

  // Initialize PlayCanvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let destroyed = false;

    (async () => {
      const app = await initializeApp(canvas);
      if (destroyed) {
        app.destroy();
        return;
      }
      appRef.current = app;

      const cam = createCamera(app);
      cameraRef.current = cam;

      const walk = createWalkController(app, cam.entity);
      walkRef.current = walk;

      const picker = new PickerManager(app, cam.entity.camera!);
      pickerRef.current = picker;

      // Track sprint state for UI
      app.on('update', () => {
        if (walk.state.enabled) {
          setIsSprinting(walk.state.isSprinting);
        }
      });
    })();

    return () => {
      destroyed = true;
      pickerRef.current?.destroy();
      walkRef.current?.cleanup();
      cameraRef.current?.cleanup();
      appRef.current?.destroy();
      appRef.current = null;
    };
  }, []);

  // Project comments to screen each frame
  useEffect(() => {
    const app = appRef.current;
    if (!app) return;

    const handler = () => {
      const cam = cameraRef.current?.entity?.camera;
      if (!cam || comments.length === 0) {
        if (screenPositions.size > 0) setScreenPositions(new Map());
        return;
      }

      const canvas = app.graphicsDevice.canvas as HTMLCanvasElement;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const newPositions = new Map<string, ScreenPosition>();

      for (const comment of comments) {
        const worldPos = new pc.Vec3(
          comment.worldPosition.x,
          comment.worldPosition.y,
          comment.worldPosition.z
        );
        const screenPos = new pc.Vec3();
        cam.worldToScreen(worldPos, screenPos);

        newPositions.set(comment.id, {
          x: screenPos.x,
          y: screenPos.y,
          visible:
            screenPos.z > 0 &&
            screenPos.x >= 0 &&
            screenPos.x <= w &&
            screenPos.y >= 0 &&
            screenPos.y <= h,
        });
      }

      setScreenPositions(newPositions);
    };

    app.on('update', handler);
    return () => {
      app.off('update', handler);
    };
  }, [comments, screenPositions.size]);

  // Handle mode switching
  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.state.enabled = mode === 'orbit';
    }
    if (walkRef.current) {
      if (mode === 'walk') {
        walkRef.current.enterWalkMode();
      } else {
        walkRef.current.exitWalkMode();
      }
    }
  }, [mode]);

  // ESC exits walk mode back to orbit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && mode === 'walk') {
        setMode('orbit');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  const handleFileUpload = useCallback(async (file: File) => {
    const app = appRef.current;
    if (!app) return;

    if (splatRef.current) {
      splatRef.current.destroy();
      splatRef.current = null;
    }

    setLoading(true);
    try {
      const entity = await loadSplatFile(app, file);
      splatRef.current = entity;
      setHasFile(true);
    } catch (err) {
      console.error('Failed to load splat:', err);
    }
    setLoading(false);
  }, []);

  const handleCanvasClick = useCallback(
    async (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (mode !== 'comment' || !pickerRef.current || pendingComment) return;

      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const result = await pickerRef.current.pick(x, y);
      if (result) {
        setPendingComment({
          worldPos: {
            x: result.worldPoint.x,
            y: result.worldPoint.y,
            z: result.worldPoint.z,
          },
          screenPos: { x: e.clientX, y: e.clientY },
        });
      }
    },
    [mode, pendingComment]
  );

  const handleCommentSubmit = useCallback(
    (text: string) => {
      if (!pendingComment) return;

      const comment: Comment = {
        id: uuid(),
        worldPosition: pendingComment.worldPos,
        text,
        createdAt: new Date(),
      };

      addComment(comment);
      setPendingComment(null);
    },
    [pendingComment, addComment]
  );

  const handleClearComments = useCallback(() => {
    const store = useCommentStore.getState();
    for (const c of store.comments) {
      removeComment(c.id);
    }
  }, [removeComment]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file && (file.name.endsWith('.splat') || file.name.endsWith('.ply'))) {
        handleFileUpload(file);
      }
    },
    [handleFileUpload]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <canvas
        ref={canvasRef}
        className={`w-full h-full ${mode === 'comment' ? 'cursor-crosshair' : ''}`}
        onClick={handleCanvasClick}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".splat,.ply"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file);
        }}
      />

      <Toolbar
        mode={mode}
        onModeChange={setMode}
        onUpload={() => fileInputRef.current?.click()}
        hasFile={hasFile}
        commentCount={comments.length}
        onClearComments={handleClearComments}
        isSprinting={isSprinting}
      />

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-30">
          <div className="bg-zinc-900 border border-zinc-700 rounded-lg px-6 py-4">
            <p className="text-white text-sm">Loading splat...</p>
          </div>
        </div>
      )}

      {!hasFile && !loading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="text-center text-zinc-500">
            <p className="text-lg">Drop a .splat or .ply file here</p>
            <p className="text-sm mt-1">or use the Upload button above</p>
          </div>
        </div>
      )}

      {/* Crosshair in walk mode */}
      {mode === 'walk' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="w-1 h-1 bg-white rounded-full opacity-60" />
        </div>
      )}

      {/* Comment markers overlay */}
      <div className="absolute inset-0 pointer-events-none z-10">
        {comments.map((comment) => {
          const pos = screenPositions.get(comment.id);
          if (!pos) return null;
          return (
            <CommentMarker
              key={comment.id}
              comment={comment}
              screenPos={pos}
              onDelete={removeComment}
            />
          );
        })}
      </div>

      {/* Pending comment input */}
      {pendingComment && (
        <div className="absolute inset-0 pointer-events-none z-40">
          <CommentInput
            position={pendingComment.screenPos}
            onSubmit={handleCommentSubmit}
            onCancel={() => setPendingComment(null)}
          />
        </div>
      )}
    </div>
  );
}
