export type AgentEventType =
  | 'FILE_SWITCH'
  | 'FILE_SAVE'
  | 'TERMINAL_CMD'
  | 'CODE_COMMENT'
  | 'MESSAGE_RECEIVED';

export interface AgentEventPayload {
  // VS Code events
  filePath?: string;
  language?: string;
  projectName?: string;
  content?: string;
  lineCount?: number;
  command?: string;
  exitCode?: number;
  cwd?: string;
  // Slack events
  text?: string;
  channel?: string;
  userName?: string;
}

export interface AgentEvent {
  id: string;
  source: 'vscode' | 'slack';
  type: AgentEventType;
  payload: AgentEventPayload;
  timestamp: number;
  sessionId: string;
}
