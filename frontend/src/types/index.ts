export type ModuleKey =
  | 'dashboard'
  | 'files'
  | 'chat'
  | 'studio'
  | 'research'
  | 'knowledge'
  | 'learning'
  | 'labs'
  | 'agents'
  | 'orchestrator'
  | 'security'
  | 'mcp'
  | 'skills'
  | 'models'
  | 'monitor'
  | 'settings';

export interface UserInfo {
  id: string;
  username: string;
  email: string;
  display_name: string;
  role: string;
  is_active: boolean;
  totp_enabled: boolean;
}

export interface FileItem {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  mime: string;
  modified_at: string;
  is_favorite: boolean;
  is_archived: boolean;
  is_trashed: boolean;
}

export interface ProjectInfo {
  id: string;
  name: string;
  slug: string;
  kind: string;
  root_path: string;
  description: string;
  status: string;
  is_favorite?: boolean;
  memory_json?: Record<string, any>;
  context_include?: string[];
  context_exclude?: string[];
  index_summary?: Record<string, any>;
  updated_at?: string;
}

export interface ModelProvider {
  id: string;
  name: string;
  provider_type: string;
  model_id: string;
  base_url: string;
  api_key_masked?: string;
  size_label: string;
  quantization: string;
  context_window: number;
  temperature: number;
  top_p: number;
  max_tokens: number;
  priority: number;
  is_active: boolean;
  is_default: boolean;
  last_status: string;
  last_latency_ms: number;
  last_tokens_per_sec: number;
  total_prompt_tokens: number;
  total_completion_tokens: number;
  last_error: string;
}

export interface AgentInfo {
  id: string;
  name: string;
  role_key: string;
  specialty: string;
  system_prompt: string;
  model_provider_id: string | null;
  project_id: string | null;
  status: string;
  active_task: string;
  allowed_tools: string[];
  allowed_mcp_ids: string[];
  assigned_skill_ids: string[];
  is_security_agent: boolean;
  total_tokens_used: number;
  total_runtime_sec: number;
  task_history: any[];
  outputs: any[];
  error_logs: any[];
}
