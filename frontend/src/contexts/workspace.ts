import { createContext, useContext } from 'react'
import type { Capabilities, Task } from '../services/api'
import type { BrowserJobs, BrowserTask } from '../features/processing/jobs'
import type { Strategy } from '../features/processing/providers'
import type { UploadSource } from '../features/workbench/droppedFiles'

export type UploadItem = UploadSource & {id: number; status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled'; loaded: number; error?: string}
export interface Workspace {
  caps?: Capabilities;
  capError?: string;
  tasks: Task[];
  deviceTasks: BrowserTask[];
  deviceJobs: BrowserJobs;
  strategy: Strategy;
  setStrategy(value: Strategy): void;
  taskError?: string;
  uploads: UploadItem[];
  revision: number;
  addFiles(files: File[], folder: string): void;
  addDropped(data:DataTransfer, folder:string): void;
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
