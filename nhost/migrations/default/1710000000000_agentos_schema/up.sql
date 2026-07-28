CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE public.task_status AS ENUM ('backlog', 'queued', 'running', 'blocked', 'awaiting_approval', 'completed', 'failed', 'cancelled');
CREATE TYPE public.run_status AS ENUM ('queued', 'running', 'completed', 'failed', 'cancelled');
CREATE TYPE public.approval_status AS ENUM ('pending', 'approved', 'rejected', 'expired');
CREATE TYPE public.team_member_role AS ENUM ('owner', 'admin', 'member', 'viewer');
CREATE TYPE public.agent_role AS ENUM ('developer', 'tester', 'project_manager', 'data_analyst', 'production_planner', 'ui_ux', 'documentation', 'custom');
CREATE TYPE public.task_priority AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE public.run_step_kind AS ENUM ('queued', 'planning', 'tool_call', 'tool_result', 'model_response', 'approval_requested', 'completed', 'failed');
CREATE TYPE public.knowledge_source_status AS ENUM ('pending', 'processing', 'ready', 'failed');

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.detach_child_tasks()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.tasks
  SET parent_task_id = NULL
  WHERE team_id = OLD.team_id
    AND parent_task_id = OLD.id;
  RETURN OLD;
END;
$$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 120),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.team_member_role NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (team_id, user_id)
);

CREATE TABLE public.agents (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  role public.agent_role NOT NULL,
  system_prompt text NOT NULL CHECK (char_length(trim(system_prompt)) > 0),
  model text NOT NULL CHECK (char_length(trim(model)) > 0),
  temperature numeric(3, 2) NOT NULL DEFAULT 0.20 CHECK (temperature >= 0 AND temperature <= 2),
  tool_policy jsonb NOT NULL DEFAULT '{"mode":"approval_required"}'::jsonb CHECK (jsonb_typeof(tool_policy) = 'object'),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(permissions) = 'object'),
  max_runtime_seconds integer NOT NULL DEFAULT 300 CHECK (max_runtime_seconds BETWEEN 1 AND 3600),
  max_input_tokens integer NOT NULL DEFAULT 32000 CHECK (max_input_tokens BETWEEN 1 AND 200000),
  max_output_tokens integer NOT NULL DEFAULT 8000 CHECK (max_output_tokens BETWEEN 1 AND 100000),
  max_cost_cents integer NOT NULL DEFAULT 500 CHECK (max_cost_cents BETWEEN 0 AND 1000000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (team_id, id),
  UNIQUE (team_id, name)
);

CREATE TABLE public.agent_tools (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL,
  tool_key text NOT NULL CHECK (tool_key IN ('http', 'database', 'knowledge', 'github')),
  policy jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(policy) = 'object'),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (team_id, agent_id, tool_key),
  FOREIGN KEY (team_id, agent_id) REFERENCES public.agents(team_id, id) ON DELETE CASCADE
);

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  agent_id uuid,
  parent_task_id uuid,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 240),
  instructions text NOT NULL DEFAULT '',
  priority public.task_priority NOT NULL DEFAULT 'normal',
  status public.task_status NOT NULL DEFAULT 'backlog',
  dependencies jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(dependencies) = 'array'),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (team_id, agent_id) REFERENCES public.agents(team_id, id) ON DELETE RESTRICT,
  UNIQUE (team_id, id),
  FOREIGN KEY (team_id, parent_task_id) REFERENCES public.tasks(team_id, id) ON DELETE RESTRICT,
  CHECK ((status = 'completed' AND completed_at IS NOT NULL) OR status <> 'completed')
);

CREATE TABLE public.task_runs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  agent_id uuid NOT NULL,
  status public.run_status NOT NULL DEFAULT 'queued',
  attempt integer NOT NULL DEFAULT 1 CHECK (attempt BETWEEN 1 AND 20),
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cost_cents integer NOT NULL DEFAULT 0 CHECK (cost_cents >= 0),
  started_at timestamptz,
  completed_at timestamptz,
  error jsonb,
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (team_id, task_id) REFERENCES public.tasks(team_id, id) ON DELETE CASCADE,
  FOREIGN KEY (team_id, agent_id) REFERENCES public.agents(team_id, id) ON DELETE RESTRICT,
  UNIQUE (team_id, id),
  CHECK ((status IN ('completed', 'failed', 'cancelled') AND completed_at IS NOT NULL) OR status NOT IN ('completed', 'failed', 'cancelled'))
);

CREATE TABLE public.run_steps (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  run_id uuid NOT NULL,
  sequence integer NOT NULL CHECK (sequence >= 0),
  kind public.run_step_kind NOT NULL,
  message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  error jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (team_id, run_id, sequence),
  FOREIGN KEY (team_id, run_id) REFERENCES public.task_runs(team_id, id) ON DELETE CASCADE
);

CREATE TABLE public.memories (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  agent_id uuid,
  content text NOT NULL CHECK (char_length(trim(content)) > 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  embedding real[] NOT NULL CHECK (cardinality(embedding) = 1536),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (team_id, agent_id) REFERENCES public.agents(team_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.knowledge_sources (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 240),
  source_type text NOT NULL CHECK (source_type IN ('text', 'markdown', 'pdf', 'docx', 'url')),
  storage_path text,
  raw_text text,
  status public.knowledge_source_status NOT NULL DEFAULT 'pending',
  assigned_agent_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(assigned_agent_ids) = 'array'),
  error jsonb,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (team_id, id),
  CHECK (storage_path IS NOT NULL OR raw_text IS NOT NULL)
);

CREATE TABLE public.knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  source_id uuid NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  content text NOT NULL CHECK (char_length(trim(content)) > 0),
  embedding real[] NOT NULL CHECK (cardinality(embedding) = 1536),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (team_id, source_id, position),
  FOREIGN KEY (team_id, source_id) REFERENCES public.knowledge_sources(team_id, id) ON DELETE CASCADE
);

CREATE TABLE public.approvals (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  task_id uuid,
  run_id uuid,
  status public.approval_status NOT NULL DEFAULT 'pending',
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  decided_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  request_payload jsonb NOT NULL CHECK (jsonb_typeof(request_payload) = 'object'),
  decision_note text,
  expires_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (team_id, task_id) REFERENCES public.tasks(team_id, id) ON DELETE CASCADE,
  FOREIGN KEY (team_id, run_id) REFERENCES public.task_runs(team_id, id) ON DELETE CASCADE,
  CHECK ((status = 'pending' AND decided_at IS NULL) OR (status <> 'pending' AND decided_at IS NOT NULL))
);

CREATE TABLE public.usage_records (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  agent_id uuid,
  run_id uuid,
  model text NOT NULL CHECK (char_length(trim(model)) > 0),
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cost_cents integer NOT NULL DEFAULT 0 CHECK (cost_cents >= 0),
  recorded_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (team_id, agent_id) REFERENCES public.agents(team_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (team_id, run_id) REFERENCES public.task_runs(team_id, id) ON DELETE RESTRICT
);

CREATE INDEX team_members_user_team_idx ON public.team_members (user_id, team_id);
CREATE INDEX agents_team_status_idx ON public.agents (team_id, is_active);
CREATE INDEX tasks_team_status_idx ON public.tasks (team_id, status, updated_at DESC);
CREATE INDEX task_runs_team_status_idx ON public.task_runs (team_id, status, created_at ASC);
CREATE INDEX run_steps_run_sequence_idx ON public.run_steps (team_id, run_id, sequence);
CREATE INDEX approvals_team_status_idx ON public.approvals (team_id, status, created_at ASC);
CREATE INDEX knowledge_sources_team_status_idx ON public.knowledge_sources (team_id, status);
CREATE INDEX knowledge_chunks_team_source_idx ON public.knowledge_chunks (team_id, source_id, position);
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER teams_set_updated_at BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER team_members_set_updated_at BEFORE UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER agents_set_updated_at BEFORE UPDATE ON public.agents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER agent_tools_set_updated_at BEFORE UPDATE ON public.agent_tools FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER tasks_detach_children BEFORE DELETE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.detach_child_tasks();
CREATE TRIGGER tasks_set_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER task_runs_set_updated_at BEFORE UPDATE ON public.task_runs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER run_steps_set_updated_at BEFORE UPDATE ON public.run_steps FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER memories_set_updated_at BEFORE UPDATE ON public.memories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER knowledge_sources_set_updated_at BEFORE UPDATE ON public.knowledge_sources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER knowledge_chunks_set_updated_at BEFORE UPDATE ON public.knowledge_chunks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER approvals_set_updated_at BEFORE UPDATE ON public.approvals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER usage_records_set_updated_at BEFORE UPDATE ON public.usage_records FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
