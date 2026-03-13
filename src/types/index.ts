export interface Comment {
  id: string;
  worldPosition: { x: number; y: number; z: number };
  text: string;
  createdAt: Date;
}

export interface ScreenPosition {
  x: number;
  y: number;
  visible: boolean;
}

export type ViewerMode = 'orbit' | 'comment' | 'walk';
