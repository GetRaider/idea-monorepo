CREATE EXTENSION IF NOT EXISTS vector;--> statement-breakpoint
CREATE TYPE "public"."agent_job_status" AS ENUM('pending', 'running', 'awaiting_confirmation', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."agent_mode" AS ENUM('execute', 'ask');--> statement-breakpoint
CREATE TYPE "public"."agent_report_status" AS ENUM('implemented', 'blocked', 'partial');--> statement-breakpoint
CREATE TYPE "public"."agent_run_status" AS ENUM('running', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."agent_source_type" AS ENUM('doc', 'task');--> statement-breakpoint
CREATE TYPE "public"."agent_tool_execution_status" AS ENUM('reserved', 'rejected', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."ai_provider" AS ENUM('ollama', 'openai');--> statement-breakpoint
CREATE TYPE "public"."allocation_tier" AS ENUM('p0', 'p1', 'p2', 'p3');--> statement-breakpoint
CREATE TYPE "public"."autoscale_mode" AS ENUM('locked', 'fixed_length', 'flexible');--> statement-breakpoint
CREATE TYPE "public"."calendar_rsvp_status" AS ENUM('yes', 'no', 'maybe');--> statement-breakpoint
CREATE TYPE "public"."confirmation_decision" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."counter_day_outcome" AS ENUM('met', 'excused', 'failed');--> statement-breakpoint
CREATE TYPE "public"."counter_occurrence_source" AS ENUM('manual', 'task', 'system');--> statement-breakpoint
CREATE TYPE "public"."counter_occurrence_status" AS ENUM('completed', 'skipped', 'failed');--> statement-breakpoint
CREATE TYPE "public"."counter_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."doc_type" AS ENUM('common', 'goal');--> statement-breakpoint
CREATE TYPE "public"."execution_executor_type" AS ENUM('human', 'ai');--> statement-breakpoint
CREATE TYPE "public"."goal_status" AS ENUM('todo', 'active', 'paused', 'wont_do', 'done');--> statement-breakpoint
CREATE TYPE "public"."task_lifecycle_action" AS ENUM('done', 'cancelled', 'delete');--> statement-breakpoint
CREATE TYPE "public"."message_role" AS ENUM('user', 'assistant', 'tool');--> statement-breakpoint
CREATE TYPE "public"."relation_entity_type" AS ENUM('task', 'doc', 'epic', 'event', 'space', 'doc_folder');--> statement-breakpoint
CREATE TYPE "public"."relation_kind" AS ENUM('references', 'related_to', 'depends_on');--> statement-breakpoint
CREATE TYPE "public"."relation_origin" AS ENUM('mention', 'explicit');--> statement-breakpoint
CREATE TYPE "public"."series_exception_kind" AS ENUM('skipped', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."sleep_mode" AS ENUM('derived', 'blocks');--> statement-breakpoint
CREATE TYPE "public"."space_icon" AS ENUM('briefcase', 'building', 'store', 'handshake', 'users', 'megaphone', 'presentation', 'chart', 'wallet', 'coins', 'piggyBank', 'cart', 'rocket', 'code', 'terminal', 'cpu', 'database', 'server', 'bug', 'wrench', 'hammer', 'palette', 'brush', 'camera', 'film', 'music', 'headphones', 'mic', 'gamepad', 'puzzle', 'graduation', 'flask', 'atom', 'microscope', 'lightbulb', 'newspaper', 'languages', 'heart', 'dumbbell', 'bike', 'stethoscope', 'apple', 'utensils', 'coffee', 'baby', 'dog', 'cat', 'leaf', 'tree', 'flower', 'mountain', 'plane', 'car', 'ship', 'compass', 'anchor', 'crown', 'trophy', 'gem', 'gift', 'shield', 'key', 'umbrella');--> statement-breakpoint
CREATE TYPE "public"."task_complexity" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."task_priority" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('todo', 'in_progress', 'done', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."web_search_capability" AS ENUM('native', 'tool', 'none');--> statement-breakpoint
CREATE TYPE "public"."workspace_member_role" AS ENUM('owner', 'member');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "apikeys" (
	"id" text PRIMARY KEY NOT NULL,
	"config_id" text DEFAULT 'default' NOT NULL,
	"name" text,
	"start" text,
	"reference_id" text NOT NULL,
	"prefix" text,
	"key" text NOT NULL,
	"refill_interval" integer,
	"refill_amount" integer,
	"last_refill_at" timestamp with time zone,
	"enabled" boolean DEFAULT true,
	"rate_limit_enabled" boolean DEFAULT true,
	"rate_limit_time_window" integer DEFAULT 86400000,
	"rate_limit_max" integer DEFAULT 10,
	"request_count" integer DEFAULT 0,
	"remaining" integer,
	"last_request" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"permissions" text,
	"metadata" text
);
--> statement-breakpoint
CREATE TABLE "jwks" (
	"id" text PRIMARY KEY NOT NULL,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone,
	"alg" text,
	"crv" text
);
--> statement-breakpoint
CREATE TABLE "oauth_access_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"client_id" text NOT NULL,
	"session_id" text,
	"user_id" text,
	"reference_id" text,
	"authorization_code_id" text,
	"resources" text[],
	"requested_user_info_claims" text[],
	"refresh_id" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"revoked" timestamp with time zone,
	"confirmation" jsonb,
	"scopes" text[] NOT NULL,
	CONSTRAINT "oauth_access_tokens_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "oauth_client_assertions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_client_resources" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"resource_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "oauth_clients" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"client_secret" text,
	"client_discovery_id" text,
	"disabled" boolean DEFAULT false,
	"skip_consent" boolean,
	"enable_end_session" boolean,
	"subject_type" text,
	"scopes" text[],
	"client_credentials_scopes" text[] DEFAULT '{}',
	"user_id" text,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone,
	"name" text,
	"uri" text,
	"icon" text,
	"contacts" text[],
	"tos" text,
	"policy" text,
	"software_id" text,
	"software_version" text,
	"software_statement" text,
	"redirect_uris" text[] NOT NULL,
	"post_logout_redirect_uris" text[],
	"backchannel_logout_uri" text,
	"backchannel_logout_session_required" boolean,
	"token_endpoint_auth_method" text,
	"application_type" text,
	"jwks" text,
	"jwks_uri" text,
	"grant_types" text[],
	"response_types" text[],
	"require_pkce" boolean,
	"dpop_bound_access_tokens" boolean DEFAULT false,
	"reference_id" text,
	"metadata" jsonb,
	CONSTRAINT "oauth_clients_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "oauth_consents" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"user_id" text,
	"reference_id" text,
	"resources" text[],
	"requested_user_info_claims" text[],
	"scopes" text[] NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_refresh_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"client_id" text NOT NULL,
	"session_id" text,
	"user_id" text NOT NULL,
	"reference_id" text,
	"authorization_code_id" text,
	"resources" text[],
	"requested_user_info_claims" text[],
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"revoked" timestamp with time zone,
	"rotated_at" timestamp with time zone,
	"rotation_replay_response" text,
	"rotation_replay_expires_at" timestamp with time zone,
	"auth_time" timestamp with time zone,
	"confirmation" jsonb,
	"scopes" text[] NOT NULL,
	CONSTRAINT "oauth_refresh_tokens_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "oauth_resources" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"name" text NOT NULL,
	"access_token_ttl" integer,
	"refresh_token_ttl" integer,
	"signing_algorithm" text,
	"signing_key_id" text,
	"allowed_scopes" text[],
	"custom_claims" jsonb,
	"dpop_bound_access_tokens_required" boolean DEFAULT false,
	"disabled" boolean DEFAULT false,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone,
	"policy_version" integer DEFAULT 1,
	"metadata" jsonb,
	CONSTRAINT "oauth_resources_identifier_unique" UNIQUE("identifier")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_chunks" (
	"id" text PRIMARY KEY NOT NULL,
	"document_id" text NOT NULL,
	"position" integer NOT NULL,
	"content" text NOT NULL,
	"embedding" vector(768) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"source_type" "agent_source_type" NOT NULL,
	"doc_id" text,
	"task_id" text,
	"title" text NOT NULL,
	CONSTRAINT "agent_documents_source_pair" CHECK (("agent_documents"."source_type" = 'doc') = ("agent_documents"."doc_id" is not null)
        and ("agent_documents"."source_type" = 'task') = ("agent_documents"."task_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "agent_memories" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"conversation_id" text,
	"content" text NOT NULL,
	"content_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_memories_content_hash_sha256" CHECK ("agent_memories"."content_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "agent_memories_content_length" CHECK (length("agent_memories"."content") <= 2000)
);
--> statement-breakpoint
CREATE TABLE "agent_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"attempt" integer NOT NULL,
	"status" "agent_run_status" NOT NULL,
	"model" text NOT NULL,
	"provider" "ai_provider" DEFAULT 'ollama' NOT NULL,
	"web_search_calls" integer,
	"estimated_cost_micro_usd" integer,
	"outcome_text" text,
	"prompt_tokens" integer,
	"completion_tokens" integer,
	"iteration_count" integer DEFAULT 0 NOT NULL,
	"max_iterations" integer NOT NULL,
	"max_duration_ms" integer NOT NULL,
	"max_tokens" integer NOT NULL,
	"error_code" text,
	"error_message" text,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "agent_tool_allows" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"tool_name" text NOT NULL,
	"arguments_json" text NOT NULL,
	"arguments_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_tool_allows_arguments_hash_sha256" CHECK ("agent_tool_allows"."arguments_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "agent_tool_executions" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"agent_run_id" text NOT NULL,
	"tool_call_id" text NOT NULL,
	"tool_name" text NOT NULL,
	"arguments" jsonb NOT NULL,
	"status" "agent_tool_execution_status" NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "autoscale_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"event_id" text NOT NULL,
	"from_date" date NOT NULL,
	"until_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "autoscale_locks_range" CHECK ("autoscale_locks"."until_date" is null or "autoscale_locks"."until_date" >= "autoscale_locks"."from_date")
);
--> statement-breakpoint
CREATE TABLE "autoscale_pieces" (
	"event_id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"source_event_id" text NOT NULL,
	"date" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_event_tasks" (
	"event_id" text NOT NULL,
	"task_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "calendar_event_tasks_event_id_task_id_pk" PRIMARY KEY("event_id","task_id")
);
--> statement-breakpoint
CREATE TABLE "calendar_event_template_tasks" (
	"template_id" text NOT NULL,
	"task_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "calendar_event_template_tasks_template_id_task_id_pk" PRIMARY KEY("template_id","task_id")
);
--> statement-breakpoint
CREATE TABLE "calendar_event_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text,
	"title" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text,
	"series_event_id" text,
	"title" text NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"all_day" boolean DEFAULT false NOT NULL,
	"time_zone" text NOT NULL,
	"recurrence" jsonb,
	"raw_rrule" text,
	"description" text DEFAULT '' NOT NULL,
	"participants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rsvp_status" "calendar_rsvp_status",
	"google_event_id" text,
	"google_etag" text,
	"google_updated_at" timestamp with time zone,
	"organizer_self" boolean DEFAULT true NOT NULL,
	"original_start_at" timestamp with time zone,
	"cancelled" boolean DEFAULT false NOT NULL,
	"autoscale_mode" "autoscale_mode",
	"buffer_before_minutes" integer DEFAULT 0 NOT NULL,
	"buffer_after_minutes" integer DEFAULT 0 NOT NULL,
	"meeting_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversation_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"job_id" text,
	"agent_run_id" text,
	"position" integer NOT NULL,
	"role" "message_role" NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"tool_calls" jsonb,
	"tool_call_id" text,
	"citations" jsonb,
	"provider_items" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"title" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "counter_days" (
	"id" text PRIMARY KEY NOT NULL,
	"counter_id" text NOT NULL,
	"local_date" date NOT NULL,
	"required" boolean DEFAULT true NOT NULL,
	"target" integer NOT NULL,
	"completed" integer NOT NULL,
	"skipped" integer NOT NULL,
	"failed" integer NOT NULL,
	"outcome" "counter_day_outcome" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "counter_links" (
	"id" text PRIMARY KEY NOT NULL,
	"counter_id" text NOT NULL,
	"task_id" text,
	"series_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "counter_links_one_target" CHECK (num_nonnulls("counter_links"."task_id", "counter_links"."series_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "counter_occurrences" (
	"id" text PRIMARY KEY NOT NULL,
	"counter_id" text NOT NULL,
	"local_date" date NOT NULL,
	"status" "counter_occurrence_status" NOT NULL,
	"skip_reason" text,
	"source" "counter_occurrence_source" NOT NULL,
	"task_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "counter_occurrences_skip_reason" CHECK (("counter_occurrences"."status" = 'skipped') = ("counter_occurrences"."skip_reason" is not null)),
	CONSTRAINT "counter_occurrences_skip_reason_length" CHECK (length("counter_occurrences"."skip_reason") <= 500)
);
--> statement-breakpoint
CREATE TABLE "counter_sections" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"name" text NOT NULL,
	"position" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "counter_sections_name_length" CHECK (length("counter_sections"."name") <= 100)
);
--> statement-breakpoint
CREATE TABLE "counter_spaces" (
	"counter_id" text NOT NULL,
	"space_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "counter_spaces_pk" PRIMARY KEY("counter_id","space_id")
);
--> statement-breakpoint
CREATE TABLE "counters" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"section_id" text,
	"counts_any_task" boolean DEFAULT false NOT NULL,
	"color" text DEFAULT '#B8A4D1' NOT NULL,
	"name" text NOT NULL,
	"schedule" jsonb NOT NULL,
	"target" integer NOT NULL,
	"time_zone" text NOT NULL,
	"anchor_date" date NOT NULL,
	"show_in_today" boolean DEFAULT true NOT NULL,
	"position" double precision DEFAULT 0 NOT NULL,
	"status" "counter_status" DEFAULT 'active' NOT NULL,
	"closed_through" date NOT NULL,
	"pending_change" jsonb,
	"pending_change_effective_date" date,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "counters_target_positive" CHECK ("counters"."target" > 0),
	CONSTRAINT "counters_color_known" CHECK ("counters"."color" in ('#B8A4D1', '#AD8570', '#93B7CC', '#A1B6A1', '#C9A2AD', '#CEBD8C', '#8FBAB5', '#A5A9B0')),
	CONSTRAINT "counters_name_length" CHECK (length("counters"."name") <= 200),
	CONSTRAINT "counters_time_zone_length" CHECK (length("counters"."time_zone") <= 100),
	CONSTRAINT "counters_pending_change_pair" CHECK (("counters"."pending_change" is null) = ("counters"."pending_change_effective_date" is null)),
	CONSTRAINT "counters_archived_at_matches_status" CHECK (("counters"."status" = 'archived') = ("counters"."archived_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "day_bounds" (
	"workspace_id" text NOT NULL,
	"weekday" smallint NOT NULL,
	"default_start_minute" integer NOT NULL,
	"default_end_minute" integer NOT NULL,
	"start_anchor_event_id" text,
	"end_anchor_event_id" text,
	"execution_minutes" integer,
	CONSTRAINT "day_bounds_workspace_id_weekday_pk" PRIMARY KEY("workspace_id","weekday"),
	CONSTRAINT "day_bounds_execution_range" CHECK ("day_bounds"."execution_minutes" between 1 and 1440),
	CONSTRAINT "day_bounds_weekday_range" CHECK ("day_bounds"."weekday" between 0 and 6),
	CONSTRAINT "day_bounds_order" CHECK (0 <= "day_bounds"."default_start_minute" and "day_bounds"."default_start_minute" < "day_bounds"."default_end_minute" and "day_bounds"."default_end_minute" <= 1800)
);
--> statement-breakpoint
CREATE TABLE "day_overrides" (
	"workspace_id" text NOT NULL,
	"date" date NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"applied_diff" jsonb,
	"applied_at" timestamp with time zone,
	CONSTRAINT "day_overrides_workspace_id_date_pk" PRIMARY KEY("workspace_id","date"),
	CONSTRAINT "day_overrides_applied_pair" CHECK (("day_overrides"."applied_diff" is null) = ("day_overrides"."applied_at" is null)),
	CONSTRAINT "day_overrides_order" CHECK (0 <= "day_overrides"."start_minute" and "day_overrides"."start_minute" < "day_overrides"."end_minute" and "day_overrides"."end_minute" <= 1800)
);
--> statement-breakpoint
CREATE TABLE "doc_database_properties" (
	"id" text PRIMARY KEY NOT NULL,
	"database_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "doc_database_properties_name_length" CHECK (length("doc_database_properties"."name") <= 200),
	CONSTRAINT "doc_database_properties_type_check" CHECK ("doc_database_properties"."type" IN ('title', 'text', 'number', 'select', 'multi_select', 'date', 'checkbox'))
);
--> statement-breakpoint
CREATE TABLE "doc_database_views" (
	"id" text PRIMARY KEY NOT NULL,
	"database_id" text NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'table' NOT NULL,
	"sorts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"filters" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "doc_database_views_kind_check" CHECK ("doc_database_views"."kind" = 'table')
);
--> statement-breakpoint
CREATE TABLE "doc_databases" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"host_doc_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doc_databases_name_length" CHECK (length("doc_databases"."name") <= 200)
);
--> statement-breakpoint
CREATE TABLE "doc_folders" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"parent_id" text,
	"name" text NOT NULL,
	"position" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doc_folders_name_length" CHECK (length("doc_folders"."name") <= 200),
	CONSTRAINT "doc_folders_parent_not_self" CHECK ("doc_folders"."parent_id" is null OR "doc_folders"."parent_id" <> "doc_folders"."id")
);
--> statement-breakpoint
CREATE TABLE "doc_tasks" (
	"doc_id" text NOT NULL,
	"task_id" text NOT NULL,
	CONSTRAINT "doc_tasks_doc_id_task_id_pk" PRIMARY KEY("doc_id","task_id")
);
--> statement-breakpoint
CREATE TABLE "doc_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doc_templates_name_length" CHECK (length("doc_templates"."name") <= 200),
	CONSTRAINT "doc_templates_description_length" CHECK (length("doc_templates"."description") <= 500)
);
--> statement-breakpoint
CREATE TABLE "docs" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"folder_id" text,
	"database_id" text,
	"properties" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"type" "doc_type" NOT NULL,
	"doc_key" text NOT NULL,
	"title" text NOT NULL,
	"body" jsonb NOT NULL,
	"goal_status" "goal_status",
	"goal_priority" "task_priority",
	"goal_deadline" date,
	"goal_year" integer,
	"goal_quarter" integer,
	"plain_text" jsonb NOT NULL,
	"research_name" text,
	"research_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "docs_title_length" CHECK (length("docs"."title") <= 200),
	CONSTRAINT "docs_goal_status_matches_type" CHECK (("docs"."type" = 'goal') = ("docs"."goal_status" is not null)),
	CONSTRAINT "docs_goal_priority_matches_type" CHECK (("docs"."type" = 'goal') = ("docs"."goal_priority" is not null)),
	CONSTRAINT "docs_goal_deadline_requires_goal" CHECK ("docs"."goal_deadline" is null OR "docs"."type" = 'goal'),
	CONSTRAINT "docs_goal_period_requires_goal" CHECK (("docs"."goal_year" is null AND "docs"."goal_quarter" is null) OR "docs"."type" = 'goal'),
	CONSTRAINT "docs_goal_quarter_requires_year" CHECK ("docs"."goal_quarter" is null OR ("docs"."goal_year" is not null AND "docs"."goal_quarter" between 1 and 4)),
	CONSTRAINT "docs_database_doc_has_no_folder" CHECK ("docs"."database_id" is null OR "docs"."folder_id" is null),
	CONSTRAINT "docs_research_pair" CHECK (("docs"."research_name" is null) = ("docs"."research_url" is null)),
	CONSTRAINT "docs_research_name_length" CHECK (length("docs"."research_name") <= 200),
	CONSTRAINT "docs_research_url_length" CHECK (length("docs"."research_url") <= 2048)
);
--> statement-breakpoint
CREATE TABLE "entity_relations" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"source_type" "relation_entity_type" NOT NULL,
	"source_id" text NOT NULL,
	"target_type" "relation_entity_type" NOT NULL,
	"target_id" text NOT NULL,
	"kind" "relation_kind" NOT NULL,
	"origin" "relation_origin" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entity_relations_references_origin" CHECK (("entity_relations"."kind" = 'references') = ("entity_relations"."origin" = 'mention')),
	CONSTRAINT "entity_relations_explicit_origin" CHECK (("entity_relations"."kind" in ('related_to', 'depends_on')) = ("entity_relations"."origin" = 'explicit')),
	CONSTRAINT "entity_relations_related_order" CHECK ("entity_relations"."kind" <> 'related_to' OR ("entity_relations"."source_type", "entity_relations"."source_id") < ("entity_relations"."target_type", "entity_relations"."target_id"))
);
--> statement-breakpoint
CREATE TABLE "epics" (
	"id" text PRIMARY KEY NOT NULL,
	"space_id" text NOT NULL,
	"section_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"priority" "task_priority" DEFAULT 'medium' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "epics_name_length" CHECK (length("epics"."name") <= 80),
	CONSTRAINT "epics_description_length" CHECK (length("epics"."description") <= 4000)
);
--> statement-breakpoint
CREATE TABLE "execution_current" (
	"workspace_id" text PRIMARY KEY NOT NULL,
	"task_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "execution_queue" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"task_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "execution_session_tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"task_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"intervals" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "execution_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"title" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_seconds" integer,
	"executor_type" "execution_executor_type" DEFAULT 'human' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "execution_sessions_title_length" CHECK (length("execution_sessions"."title") <= 200)
);
--> statement-breakpoint
CREATE TABLE "goal_activity" (
	"id" text PRIMARY KEY NOT NULL,
	"goal_id" text NOT NULL,
	"kind" text NOT NULL,
	"text" text,
	"from_value" text,
	"to_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_activity_text_length" CHECK (length("goal_activity"."text") <= 4000),
	CONSTRAINT "goal_activity_comment_has_text" CHECK (("goal_activity"."kind" = 'comment') = ("goal_activity"."text" is not null))
);
--> statement-breakpoint
CREATE TABLE "google_calendar_integrations" (
	"user_id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"calendar_id" text DEFAULT 'primary' NOT NULL,
	"sync_token" text,
	"last_sync_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"user_message_id" text NOT NULL,
	"status" "agent_job_status" NOT NULL,
	"mode" "agent_mode" DEFAULT 'execute' NOT NULL,
	"focal_task_id" text,
	"focal_doc_id" text,
	"web_research" boolean DEFAULT false NOT NULL,
	"web_search_capability" "web_search_capability" DEFAULT 'none' NOT NULL,
	"idempotency_key" text NOT NULL,
	"pending_tool_calls" jsonb,
	"confirmation_decision" "confirmation_decision",
	"error_code" text,
	"error_message" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jobs_focal_one_target" CHECK (num_nonnulls("jobs"."focal_task_id", "jobs"."focal_doc_id") <= 1)
);
--> statement-breakpoint
CREATE TABLE "recurring_series" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"anchor" timestamp with time zone NOT NULL,
	"rule" jsonb NOT NULL,
	"rule_version" integer NOT NULL,
	"stopped_at" timestamp with time zone,
	"rule_effective_at" timestamp with time zone NOT NULL,
	"cursor_rule_version" integer NOT NULL,
	"generated_through_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "series_exceptions" (
	"id" text PRIMARY KEY NOT NULL,
	"series_id" text NOT NULL,
	"occurrence_key" text NOT NULL,
	"kind" "series_exception_kind" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "series_template_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"series_id" text NOT NULL,
	"effective_at" timestamp with time zone NOT NULL,
	"template" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "space_folders" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"name" text NOT NULL,
	"emoji" text,
	"position" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "space_folders_name_length" CHECK (length("space_folders"."name") <= 200),
	CONSTRAINT "space_folders_emoji_length" CHECK (length("space_folders"."emoji") <= 16)
);
--> statement-breakpoint
CREATE TABLE "space_progress_stages" (
	"id" text PRIMARY KEY NOT NULL,
	"space_id" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "space_sections" (
	"id" text PRIMARY KEY NOT NULL,
	"space_id" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "space_sections_name_length" CHECK (length("space_sections"."name") <= 80)
);
--> statement-breakpoint
CREATE TABLE "spaces" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_folder_id" text,
	"is_inbox" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"emoji" text,
	"color" text DEFAULT '#B8A4D1' NOT NULL,
	"icon" "space_icon",
	"position" double precision DEFAULT 0 NOT NULL,
	"task_key_prefix" text,
	"task_seq" integer DEFAULT 0 NOT NULL,
	"allocation_tier" "allocation_tier",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spaces_color_known" CHECK ("spaces"."color" in ('#B8A4D1', '#AD8570', '#93B7CC', '#A1B6A1', '#C9A2AD', '#CEBD8C', '#8FBAB5', '#A5A9B0')),
	CONSTRAINT "spaces_task_key_prefix_length" CHECK ("spaces"."task_key_prefix" is null OR length("spaces"."task_key_prefix") <= 16),
	CONSTRAINT "spaces_name_length" CHECK (length("spaces"."name") <= 200),
	CONSTRAINT "spaces_emoji_length" CHECK (length("spaces"."emoji") <= 16)
);
--> statement-breakpoint
CREATE TABLE "task_agent_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"task_id" text NOT NULL,
	"user_id" text NOT NULL,
	"summary" text NOT NULL,
	"status" "agent_report_status" NOT NULL,
	"artifact_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"decisions" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_lifecycle_locks" (
	"task_id" text PRIMARY KEY NOT NULL,
	"transition_id" text NOT NULL,
	"action" "task_lifecycle_action" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_references" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"task_id" text NOT NULL,
	"kind" text NOT NULL,
	"doc_id" text,
	"conversation_id" text,
	"url" text,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_references_url_length" CHECK (length("task_references"."url") <= 2048),
	CONSTRAINT "task_references_title_length" CHECK (length("task_references"."title") <= 200),
	CONSTRAINT "task_references_kind" CHECK ("task_references"."kind" in ('doc', 'conversation', 'url')),
	CONSTRAINT "task_references_target" CHECK ((
        ("task_references"."kind" = 'doc' and "task_references"."doc_id" is not null and "task_references"."conversation_id" is null and "task_references"."url" is null)
        or ("task_references"."kind" = 'conversation' and "task_references"."conversation_id" is not null and "task_references"."doc_id" is null and "task_references"."url" is null)
        or ("task_references"."kind" = 'url' and "task_references"."url" is not null and "task_references"."doc_id" is null and "task_references"."conversation_id" is null)
      ))
);
--> statement-breakpoint
CREATE TABLE "task_schedule_slots" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"task_id" text NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "task_schedule_slots_end_after_start" CHECK ("task_schedule_slots"."end_at" > "task_schedule_slots"."start_at")
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"task_key" text NOT NULL,
	"summary" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"outcome" text DEFAULT '' NOT NULL,
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"priority" "task_priority" DEFAULT 'medium' NOT NULL,
	"complexity" "task_complexity",
	"due_date" timestamp with time zone,
	"estimation_minutes" integer NOT NULL,
	"owner_id" text NOT NULL,
	"series_id" text,
	"occurrence_key" text,
	"occurrence_anchor" timestamp with time zone,
	"origin_series_id" text,
	"overridden_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"acceptance_criteria" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recurrence" jsonb,
	"section_id" text NOT NULL,
	"progress_stage_id" text,
	"epic_id" text,
	"parent_task_id" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasks_summary_length" CHECK (length("tasks"."summary") <= 500),
	CONSTRAINT "tasks_outcome_length" CHECK (length("tasks"."outcome") <= 500),
	CONSTRAINT "tasks_description_length" CHECK (length("tasks"."description") <= 20000),
	CONSTRAINT "tasks_estimation_minutes_positive" CHECK ("tasks"."estimation_minutes" > 0),
	CONSTRAINT "tasks_completed_at_matches_status" CHECK (("tasks"."status" = 'done') = ("tasks"."completed_at" is not null)),
	CONSTRAINT "tasks_cancelled_at_matches_status" CHECK (("tasks"."status" = 'cancelled') = ("tasks"."cancelled_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "time_allocations" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"weekday" smallint NOT NULL,
	"minutes" integer NOT NULL,
	"min_minutes" integer NOT NULL,
	"max_minutes" integer NOT NULL,
	CONSTRAINT "time_allocations_weekday_range" CHECK ("time_allocations"."weekday" between 0 and 6),
	CONSTRAINT "time_allocations_floor_cap" CHECK (0 <= "time_allocations"."min_minutes" and "time_allocations"."min_minutes" <= "time_allocations"."minutes" and "time_allocations"."minutes" <= "time_allocations"."max_minutes" and "time_allocations"."max_minutes" <= 1440)
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"calendar_enabled" boolean DEFAULT true NOT NULL,
	"counters_enabled" boolean DEFAULT true NOT NULL,
	"ai_enabled" boolean DEFAULT false NOT NULL,
	"sleep_mode" "sleep_mode" DEFAULT 'derived' NOT NULL,
	"sleep_min_minutes" integer DEFAULT 480 NOT NULL,
	"time_zone" text DEFAULT 'UTC' NOT NULL,
	"time_format" text DEFAULT '24h' NOT NULL,
	"week_start" text DEFAULT 'monday' NOT NULL,
	"start_page" text DEFAULT 'overview' NOT NULL,
	"notify_block_start" boolean DEFAULT true NOT NULL,
	"notify_counters" boolean DEFAULT false NOT NULL,
	"show_busy" boolean DEFAULT true NOT NULL,
	"event_minutes" integer DEFAULT 30 NOT NULL,
	"event_autoscale" text DEFAULT 'flexible' NOT NULL,
	"counters_on_overview" boolean DEFAULT true NOT NULL,
	"counter_skip" text DEFAULT 'neutral' NOT NULL,
	"agent_mode" text DEFAULT 'execute' NOT NULL,
	"agent_asks_first" boolean DEFAULT true NOT NULL,
	"agent_web_search" boolean DEFAULT false NOT NULL,
	"agent_task_target" text DEFAULT 'named' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_members" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" "workspace_member_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"logo" text,
	"goal_years" integer[] DEFAULT '{}' NOT NULL,
	"hidden_templates" text[] DEFAULT '{}' NOT NULL,
	"doc_seq" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspaces_name_length" CHECK (length("workspaces"."name") <= 200),
	CONSTRAINT "workspaces_logo_length" CHECK (length("workspaces"."logo") <= 80000)
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_access_tokens" ADD CONSTRAINT "oauth_access_tokens_client_id_oauth_clients_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_clients"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_access_tokens" ADD CONSTRAINT "oauth_access_tokens_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_access_tokens" ADD CONSTRAINT "oauth_access_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_access_tokens" ADD CONSTRAINT "oauth_access_tokens_refresh_id_oauth_refresh_tokens_id_fk" FOREIGN KEY ("refresh_id") REFERENCES "public"."oauth_refresh_tokens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_client_resources" ADD CONSTRAINT "oauth_client_resources_client_id_oauth_clients_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_clients"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_client_resources" ADD CONSTRAINT "oauth_client_resources_resource_id_oauth_resources_identifier_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."oauth_resources"("identifier") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_clients" ADD CONSTRAINT "oauth_clients_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_consents" ADD CONSTRAINT "oauth_consents_client_id_oauth_clients_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_clients"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_consents" ADD CONSTRAINT "oauth_consents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_refresh_tokens" ADD CONSTRAINT "oauth_refresh_tokens_client_id_oauth_clients_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_clients"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_refresh_tokens" ADD CONSTRAINT "oauth_refresh_tokens_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_refresh_tokens" ADD CONSTRAINT "oauth_refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_chunks" ADD CONSTRAINT "agent_chunks_document_id_agent_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."agent_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_documents" ADD CONSTRAINT "agent_documents_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_documents" ADD CONSTRAINT "agent_documents_doc_id_docs_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_documents" ADD CONSTRAINT "agent_documents_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_memories" ADD CONSTRAINT "agent_memories_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_memories" ADD CONSTRAINT "agent_memories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_memories" ADD CONSTRAINT "agent_memories_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_tool_allows" ADD CONSTRAINT "agent_tool_allows_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_tool_allows" ADD CONSTRAINT "agent_tool_allows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_tool_executions" ADD CONSTRAINT "agent_tool_executions_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_tool_executions" ADD CONSTRAINT "agent_tool_executions_agent_run_id_agent_runs_id_fk" FOREIGN KEY ("agent_run_id") REFERENCES "public"."agent_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autoscale_locks" ADD CONSTRAINT "autoscale_locks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autoscale_locks" ADD CONSTRAINT "autoscale_locks_event_id_calendar_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autoscale_pieces" ADD CONSTRAINT "autoscale_pieces_event_id_calendar_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autoscale_pieces" ADD CONSTRAINT "autoscale_pieces_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autoscale_pieces" ADD CONSTRAINT "autoscale_pieces_source_event_id_calendar_events_id_fk" FOREIGN KEY ("source_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_tasks" ADD CONSTRAINT "calendar_event_tasks_event_id_calendar_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_tasks" ADD CONSTRAINT "calendar_event_tasks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_template_tasks" ADD CONSTRAINT "calendar_event_template_tasks_template_id_calendar_event_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."calendar_event_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_template_tasks" ADD CONSTRAINT "calendar_event_template_tasks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_templates" ADD CONSTRAINT "calendar_event_templates_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_templates" ADD CONSTRAINT "calendar_event_templates_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_series_event_id_calendar_events_id_fk" FOREIGN KEY ("series_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_agent_run_id_agent_runs_id_fk" FOREIGN KEY ("agent_run_id") REFERENCES "public"."agent_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_days" ADD CONSTRAINT "counter_days_counter_id_counters_id_fk" FOREIGN KEY ("counter_id") REFERENCES "public"."counters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_links" ADD CONSTRAINT "counter_links_counter_id_counters_id_fk" FOREIGN KEY ("counter_id") REFERENCES "public"."counters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_links" ADD CONSTRAINT "counter_links_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_occurrences" ADD CONSTRAINT "counter_occurrences_counter_id_counters_id_fk" FOREIGN KEY ("counter_id") REFERENCES "public"."counters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_occurrences" ADD CONSTRAINT "counter_occurrences_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_sections" ADD CONSTRAINT "counter_sections_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_spaces" ADD CONSTRAINT "counter_spaces_counter_id_counters_id_fk" FOREIGN KEY ("counter_id") REFERENCES "public"."counters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counter_spaces" ADD CONSTRAINT "counter_spaces_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counters" ADD CONSTRAINT "counters_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counters" ADD CONSTRAINT "counters_section_id_counter_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."counter_sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD CONSTRAINT "day_bounds_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD CONSTRAINT "day_bounds_start_anchor_event_id_calendar_events_id_fk" FOREIGN KEY ("start_anchor_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD CONSTRAINT "day_bounds_end_anchor_event_id_calendar_events_id_fk" FOREIGN KEY ("end_anchor_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_overrides" ADD CONSTRAINT "day_overrides_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_properties" ADD CONSTRAINT "doc_database_properties_database_id_doc_databases_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_databases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_views" ADD CONSTRAINT "doc_database_views_database_id_doc_databases_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_databases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_databases" ADD CONSTRAINT "doc_databases_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_databases" ADD CONSTRAINT "doc_databases_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_databases" ADD CONSTRAINT "doc_databases_host_doc_id_docs_id_fk" FOREIGN KEY ("host_doc_id") REFERENCES "public"."docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_folders" ADD CONSTRAINT "doc_folders_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_folders" ADD CONSTRAINT "doc_folders_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_folders" ADD CONSTRAINT "doc_folders_parent_id_doc_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."doc_folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_tasks" ADD CONSTRAINT "doc_tasks_doc_id_docs_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_tasks" ADD CONSTRAINT "doc_tasks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_templates" ADD CONSTRAINT "doc_templates_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_templates" ADD CONSTRAINT "doc_templates_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_folder_id_doc_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."doc_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_database_id_doc_databases_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_databases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entity_relations" ADD CONSTRAINT "entity_relations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "epics" ADD CONSTRAINT "epics_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "epics" ADD CONSTRAINT "epics_section_id_space_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."space_sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_current" ADD CONSTRAINT "execution_current_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_current" ADD CONSTRAINT "execution_current_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_queue" ADD CONSTRAINT "execution_queue_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_queue" ADD CONSTRAINT "execution_queue_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_session_tasks" ADD CONSTRAINT "execution_session_tasks_session_id_execution_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."execution_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_session_tasks" ADD CONSTRAINT "execution_session_tasks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_sessions" ADD CONSTRAINT "execution_sessions_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execution_sessions" ADD CONSTRAINT "execution_sessions_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_activity" ADD CONSTRAINT "goal_activity_goal_id_docs_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "google_calendar_integrations" ADD CONSTRAINT "google_calendar_integrations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_focal_task_id_tasks_id_fk" FOREIGN KEY ("focal_task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_focal_doc_id_docs_id_fk" FOREIGN KEY ("focal_doc_id") REFERENCES "public"."docs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_series" ADD CONSTRAINT "recurring_series_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "series_exceptions" ADD CONSTRAINT "series_exceptions_series_id_recurring_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."recurring_series"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "series_template_versions" ADD CONSTRAINT "series_template_versions_series_id_recurring_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."recurring_series"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "space_folders" ADD CONSTRAINT "space_folders_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "space_progress_stages" ADD CONSTRAINT "space_progress_stages_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "space_sections" ADD CONSTRAINT "space_sections_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spaces" ADD CONSTRAINT "spaces_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spaces" ADD CONSTRAINT "spaces_space_folder_id_space_folders_id_fk" FOREIGN KEY ("space_folder_id") REFERENCES "public"."space_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_agent_reports" ADD CONSTRAINT "task_agent_reports_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_agent_reports" ADD CONSTRAINT "task_agent_reports_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_agent_reports" ADD CONSTRAINT "task_agent_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_lifecycle_locks" ADD CONSTRAINT "task_lifecycle_locks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_references" ADD CONSTRAINT "task_references_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_references" ADD CONSTRAINT "task_references_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_references" ADD CONSTRAINT "task_references_doc_id_docs_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_references" ADD CONSTRAINT "task_references_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_schedule_slots" ADD CONSTRAINT "task_schedule_slots_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_schedule_slots" ADD CONSTRAINT "task_schedule_slots_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_series_id_recurring_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."recurring_series"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_section_id_space_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."space_sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_progress_stage_id_space_progress_stages_id_fk" FOREIGN KEY ("progress_stage_id") REFERENCES "public"."space_progress_stages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_epic_id_epics_id_fk" FOREIGN KEY ("epic_id") REFERENCES "public"."epics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_parent_task_id_tasks_id_fk" FOREIGN KEY ("parent_task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_allocations" ADD CONSTRAINT "time_allocations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_allocations" ADD CONSTRAINT "time_allocations_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_userId_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "apikeys_configId_idx" ON "apikeys" USING btree ("config_id");--> statement-breakpoint
CREATE INDEX "apikeys_referenceId_idx" ON "apikeys" USING btree ("reference_id");--> statement-breakpoint
CREATE INDEX "apikeys_key_idx" ON "apikeys" USING btree ("key");--> statement-breakpoint
CREATE INDEX "oauthAccessTokens_clientId_idx" ON "oauth_access_tokens" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthAccessTokens_sessionId_idx" ON "oauth_access_tokens" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "oauthAccessTokens_userId_idx" ON "oauth_access_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthAccessTokens_authorizationCodeId_idx" ON "oauth_access_tokens" USING btree ("authorization_code_id");--> statement-breakpoint
CREATE INDEX "oauthAccessTokens_refreshId_idx" ON "oauth_access_tokens" USING btree ("refresh_id");--> statement-breakpoint
CREATE UNIQUE INDEX "oauthClientResources_clientId_resourceId_uidx" ON "oauth_client_resources" USING btree ("client_id","resource_id");--> statement-breakpoint
CREATE INDEX "oauthClientResources_clientId_idx" ON "oauth_client_resources" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthClientResources_resourceId_idx" ON "oauth_client_resources" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "oauthClients_userId_idx" ON "oauth_clients" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthConsents_clientId_idx" ON "oauth_consents" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthConsents_userId_idx" ON "oauth_consents" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshTokens_clientId_idx" ON "oauth_refresh_tokens" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshTokens_sessionId_idx" ON "oauth_refresh_tokens" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshTokens_userId_idx" ON "oauth_refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshTokens_authorizationCodeId_idx" ON "oauth_refresh_tokens" USING btree ("authorization_code_id");--> statement-breakpoint
CREATE INDEX "sessions_userId_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_chunks_document_position_unique" ON "agent_chunks" USING btree ("document_id","position");--> statement-breakpoint
CREATE INDEX "agent_chunks_embedding_hnsw_idx" ON "agent_chunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "agent_documents_doc_unique" ON "agent_documents" USING btree ("workspace_id","doc_id") WHERE "agent_documents"."doc_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "agent_documents_task_unique" ON "agent_documents" USING btree ("workspace_id","task_id") WHERE "agent_documents"."task_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "agent_memories_workspace_content_hash_unique" ON "agent_memories" USING btree ("workspace_id","content_hash");--> statement-breakpoint
CREATE INDEX "agent_memories_workspace_created_idx" ON "agent_memories" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_runs_job_attempt_unique" ON "agent_runs" USING btree ("job_id","attempt");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_tool_allows_request_unique" ON "agent_tool_allows" USING btree ("workspace_id","user_id","tool_name","arguments_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_tool_executions_job_tool_call_unique" ON "agent_tool_executions" USING btree ("job_id","tool_call_id");--> statement-breakpoint
CREATE INDEX "autoscale_locks_workspace_id_idx" ON "autoscale_locks" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "autoscale_locks_event_id_idx" ON "autoscale_locks" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "autoscale_pieces_workspace_date_idx" ON "autoscale_pieces" USING btree ("workspace_id","date");--> statement-breakpoint
CREATE INDEX "autoscale_pieces_source_event_id_idx" ON "autoscale_pieces" USING btree ("source_event_id");--> statement-breakpoint
CREATE INDEX "calendar_event_tasks_task_id_idx" ON "calendar_event_tasks" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "calendar_event_template_tasks_task_id_idx" ON "calendar_event_template_tasks" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "calendar_events_workspace_space_start_at_idx" ON "calendar_events" USING btree ("workspace_id","space_id","start_at");--> statement-breakpoint
CREATE INDEX "calendar_events_workspace_start_at_idx" ON "calendar_events" USING btree ("workspace_id","start_at");--> statement-breakpoint
CREATE INDEX "calendar_events_series_event_id_idx" ON "calendar_events" USING btree ("series_event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "calendar_events_workspace_google_event_unique" ON "calendar_events" USING btree ("workspace_id","google_event_id") WHERE "calendar_events"."google_event_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_messages_position_unique" ON "conversation_messages" USING btree ("conversation_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "counter_days_counter_date_unique" ON "counter_days" USING btree ("counter_id","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "counter_links_counter_task_unique" ON "counter_links" USING btree ("counter_id","task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "counter_links_counter_series_unique" ON "counter_links" USING btree ("counter_id","series_id");--> statement-breakpoint
CREATE INDEX "counter_links_task_id_idx" ON "counter_links" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "counter_links_series_id_idx" ON "counter_links" USING btree ("series_id");--> statement-breakpoint
CREATE UNIQUE INDEX "counter_occurrences_counter_task_unique" ON "counter_occurrences" USING btree ("counter_id","task_id") WHERE "counter_occurrences"."task_id" is not null;--> statement-breakpoint
CREATE INDEX "counter_occurrences_counter_date_idx" ON "counter_occurrences" USING btree ("counter_id","local_date");--> statement-breakpoint
CREATE INDEX "counter_occurrences_task_id_idx" ON "counter_occurrences" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "counter_sections_workspace_id_idx" ON "counter_sections" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "counter_spaces_space_id_idx" ON "counter_spaces" USING btree ("space_id");--> statement-breakpoint
CREATE INDEX "counters_workspace_status_idx" ON "counters" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "counters_section_id_idx" ON "counters" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "doc_database_properties_database_idx" ON "doc_database_properties" USING btree ("database_id");--> statement-breakpoint
CREATE UNIQUE INDEX "doc_database_properties_position_unique" ON "doc_database_properties" USING btree ("database_id","position");--> statement-breakpoint
CREATE INDEX "doc_database_views_database_idx" ON "doc_database_views" USING btree ("database_id");--> statement-breakpoint
CREATE INDEX "doc_databases_workspace_idx" ON "doc_databases" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "doc_databases_host_doc_idx" ON "doc_databases" USING btree ("host_doc_id");--> statement-breakpoint
CREATE INDEX "doc_folders_space_id_idx" ON "doc_folders" USING btree ("space_id");--> statement-breakpoint
CREATE INDEX "doc_folders_parent_id_idx" ON "doc_folders" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "doc_tasks_task_id_idx" ON "doc_tasks" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "doc_templates_workspace_idx" ON "doc_templates" USING btree ("workspace_id");--> statement-breakpoint
CREATE UNIQUE INDEX "docs_workspace_doc_key_unique" ON "docs" USING btree ("workspace_id","doc_key");--> statement-breakpoint
CREATE INDEX "docs_workspace_id_idx" ON "docs" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "docs_space_id_idx" ON "docs" USING btree ("space_id");--> statement-breakpoint
CREATE INDEX "docs_folder_id_idx" ON "docs" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "docs_database_id_idx" ON "docs" USING btree ("database_id");--> statement-breakpoint
CREATE INDEX "docs_workspace_goal_status_idx" ON "docs" USING btree ("workspace_id","goal_status");--> statement-breakpoint
CREATE UNIQUE INDEX "entity_relations_edge_unique" ON "entity_relations" USING btree ("workspace_id","source_type","source_id","target_type","target_id","kind");--> statement-breakpoint
CREATE INDEX "entity_relations_target_idx" ON "entity_relations" USING btree ("workspace_id","target_type","target_id");--> statement-breakpoint
CREATE INDEX "entity_relations_source_idx" ON "entity_relations" USING btree ("workspace_id","source_type","source_id");--> statement-breakpoint
CREATE UNIQUE INDEX "epics_space_name_unique" ON "epics" USING btree ("space_id",lower("name"));--> statement-breakpoint
CREATE INDEX "epics_space_id_idx" ON "epics" USING btree ("space_id");--> statement-breakpoint
CREATE INDEX "epics_section_id_idx" ON "epics" USING btree ("section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "execution_queue_workspace_task_unique" ON "execution_queue" USING btree ("workspace_id","task_id");--> statement-breakpoint
CREATE INDEX "execution_queue_workspace_position_idx" ON "execution_queue" USING btree ("workspace_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "execution_session_tasks_session_task_unique" ON "execution_session_tasks" USING btree ("session_id","task_id");--> statement-breakpoint
CREATE INDEX "execution_session_tasks_task_id_idx" ON "execution_session_tasks" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "execution_sessions_open_workspace_unique" ON "execution_sessions" USING btree ("workspace_id") WHERE "execution_sessions"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "execution_sessions_workspace_started_idx" ON "execution_sessions" USING btree ("workspace_id","started_at");--> statement-breakpoint
CREATE INDEX "execution_sessions_workspace_space_started_idx" ON "execution_sessions" USING btree ("workspace_id","space_id","started_at");--> statement-breakpoint
CREATE INDEX "goal_activity_goal_created_idx" ON "goal_activity" USING btree ("goal_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_conversation_idempotency_unique" ON "jobs" USING btree ("conversation_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "jobs_focal_task_id_idx" ON "jobs" USING btree ("focal_task_id");--> statement-breakpoint
CREATE INDEX "jobs_focal_doc_id_idx" ON "jobs" USING btree ("focal_doc_id");--> statement-breakpoint
CREATE INDEX "recurring_series_workspace_stopped_idx" ON "recurring_series" USING btree ("workspace_id","stopped_at");--> statement-breakpoint
CREATE UNIQUE INDEX "series_exceptions_key_unique" ON "series_exceptions" USING btree ("series_id","occurrence_key");--> statement-breakpoint
CREATE UNIQUE INDEX "series_template_versions_effective_unique" ON "series_template_versions" USING btree ("series_id","effective_at");--> statement-breakpoint
CREATE INDEX "space_folders_workspace_id_idx" ON "space_folders" USING btree ("workspace_id");--> statement-breakpoint
CREATE UNIQUE INDEX "space_progress_stages_space_position_unique" ON "space_progress_stages" USING btree ("space_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "space_progress_stages_space_name_unique" ON "space_progress_stages" USING btree ("space_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "space_sections_space_position_unique" ON "space_sections" USING btree ("space_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "space_sections_space_name_unique" ON "space_sections" USING btree ("space_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "space_sections_default_unique" ON "space_sections" USING btree ("space_id") WHERE "space_sections"."is_default" = true;--> statement-breakpoint
CREATE INDEX "spaces_workspace_folder_idx" ON "spaces" USING btree ("workspace_id","space_folder_id");--> statement-breakpoint
CREATE UNIQUE INDEX "spaces_workspace_inbox_unique" ON "spaces" USING btree ("workspace_id") WHERE "spaces"."is_inbox" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "spaces_workspace_task_key_prefix_unique" ON "spaces" USING btree ("workspace_id","task_key_prefix") WHERE "spaces"."task_key_prefix" is not null;--> statement-breakpoint
CREATE INDEX "task_agent_reports_workspace_task_created_idx" ON "task_agent_reports" USING btree ("workspace_id","task_id","created_at");--> statement-breakpoint
CREATE INDEX "task_references_task_id_idx" ON "task_references" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_references_workspace_id_idx" ON "task_references" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "task_schedule_slots_task_id_idx" ON "task_schedule_slots" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_schedule_slots_range_idx" ON "task_schedule_slots" USING btree ("workspace_id","start_at","end_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tasks_workspace_task_key_unique" ON "tasks" USING btree ("workspace_id","task_key");--> statement-breakpoint
CREATE INDEX "tasks_section_id_idx" ON "tasks" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "tasks_epic_id_idx" ON "tasks" USING btree ("epic_id");--> statement-breakpoint
CREATE INDEX "tasks_progress_stage_id_idx" ON "tasks" USING btree ("progress_stage_id");--> statement-breakpoint
CREATE INDEX "tasks_workspace_space_status_idx" ON "tasks" USING btree ("workspace_id","space_id","status");--> statement-breakpoint
CREATE INDEX "tasks_workspace_due_date_idx" ON "tasks" USING btree ("workspace_id","due_date");--> statement-breakpoint
CREATE INDEX "tasks_parent_task_id_idx" ON "tasks" USING btree ("parent_task_id");--> statement-breakpoint
CREATE INDEX "tasks_owner_id_idx" ON "tasks" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "tasks_workspace_completed_at_idx" ON "tasks" USING btree ("workspace_id","completed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tasks_series_occurrence_key_unique" ON "tasks" USING btree ("series_id","occurrence_key") WHERE "tasks"."series_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "tasks_series_occurrence_anchor_unique" ON "tasks" USING btree ("series_id","occurrence_anchor") WHERE "tasks"."series_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "time_allocations_space_weekday_unique" ON "time_allocations" USING btree ("space_id","weekday");--> statement-breakpoint
CREATE INDEX "time_allocations_workspace_id_idx" ON "time_allocations" USING btree ("workspace_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_members_user_id_unique" ON "workspace_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_members_workspace_user_unique" ON "workspace_members" USING btree ("workspace_id","user_id");