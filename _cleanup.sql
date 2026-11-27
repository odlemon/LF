-- Part 1 cleanup: remove all test/demo/UAT data, keep exactly one firm (firm_lysp) and one
-- user (admin@lysp.ai). System tables (permissions, role_permissions, databasechangelog*,
-- identity_provider_configs, ai_provider_configs) are left untouched.
BEGIN;

-- Users: keep only the admin account. Clear its role links to non-existent roles first is not
-- needed; we keep firm_lysp's roles intact. Drop user_roles for everyone else first.
DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE uid <> '0R7WFFHPR61RS');
DELETE FROM password_reset_tokens;
DELETE FROM users WHERE uid <> '0R7WFFHPR61RS';

-- Everything else business/operational, full wipe (TRUNCATE computes FK order + cascades).
TRUNCATE TABLE
  analytics_advisor_messages,
  anomaly_flags,
  anomaly_threshold_configs,
  approval_stage_definitions,
  audit_events,
  billing_history_records,
  client_portal_users,
  client_profiles,
  client_spend_records,
  column_mapping_templates,
  conflict_checks,
  conflict_matches,
  conflict_parties,
  credit_transactions,
  data_room_datasets,
  data_room_documents,
  demo_requests,
  discount_adjustments,
  discount_tiers,
  engagement_packs,
  exchange_rates,
  fee_earner_levels,
  file_metadata,
  firm_contracts,
  firm_credit_accounts,
  firm_guardrails,
  intake_attachments,
  intake_messages,
  market_benchmark_records,
  matter_access_restrictions,
  matter_learnings,
  matter_phases,
  matter_scopes,
  negotiation_chat_messages,
  negotiation_rate_lines,
  negotiation_rounds,
  negotiations,
  notifications,
  outbound_emails,
  panel_agreements,
  password_reset_tokens,
  past_matter_records,
  phase_tasks,
  pms_connector_configs,
  practice_areas,
  pricing_generation_jobs,
  pricing_requests,
  pricing_scenario_lines,
  pricing_scenarios,
  processing_logs,
  rate_card_entries,
  rate_card_history_records,
  rate_cards,
  rate_recommendations,
  scenario_comparables,
  scenario_stage_decisions,
  scope_assumptions,
  tier_change_events,
  time_entry_records,
  tool_call_logs,
  usage_events,
  usage_period_aggregates,
  volume_discount_programs
CASCADE;

-- Firms: keep only firm_lysp, then re-badge it as Harrington Sloane LLP.
DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE firm_uid NOT IN ('firm_lysp', 'system'));
DELETE FROM roles WHERE firm_uid NOT IN ('firm_lysp', 'system');
DELETE FROM firms WHERE uid <> 'firm_lysp';

UPDATE firms
SET name = 'Harrington Sloane LLP',
    country = 'United States',
    timezone = 'America/New_York',
    status = 'ACTIVE'
WHERE uid = 'firm_lysp';

COMMIT;
