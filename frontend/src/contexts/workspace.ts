import { createContext, useContext } from 'react'
import type { Capabilities, Task } from '../services/api'

export interface UploadItem { id: number; file: File; folder: string; status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled'; loaded: number; error?: string }
export interface Workspace {
  caps?: Capabilities;
  capError?: string;
  tasks: Task[];
  taskError?: string;
  uploads: UploadItem[];
  revision: number;
  addFiles(files: File[], folder: string): void;
  cancelUpload(id: number): void;
  retryUpload(id: number): void;
  refreshTasks(): void;
  notice(key: string): void;
  changed(): void;
}
export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('Workspace provider is missing')
  return workspace
}
