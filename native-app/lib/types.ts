export type JsonRecord = Record<string, any>;

export type MeResponse = {
  authenticated: boolean;
  user?: { id: string; name: string; email: string; emailVerified?: boolean };
  profile?: JsonRecord;
  balance?: number;
  isAdmin?: boolean;
  isTester?: boolean;
  mustChangePassword?: boolean;
};

export type ModuleDefinition = {
  id: string;
  title: string;
  description: string;
  route: string;
  postRoute?: string;
  icon: string;
  adminOnly?: boolean;
  testerOnly?: boolean;
};

export type EditorCreated = {
  type: 'text' | 'image' | 'button' | 'panel' | 'shape';
  text?: string;
  image?: string | null;
  href?: string;
  parentId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type EditorElement = {
  style?: Record<string, string>;
  text?: string;
  image?: string;
  href?: string;
  action?: 'open' | 'close' | 'toggle';
  targetId?: string;
  openAnimation?: 'fade' | 'slide-up' | 'zoom' | 'none';
  clickAnimation?: 'press' | 'pulse' | 'none';
  countdown?: boolean;
  countdownEnd?: string;
  hidden?: boolean;
  deleted?: boolean;
  created?: EditorCreated;
};

export type EditorDocument = {
  elements: Record<string, EditorElement>;
};