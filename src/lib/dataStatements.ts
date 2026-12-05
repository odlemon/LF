/**
 * The product's plain statements about where data is held and what is kept. One place, so the security
 * page, the privacy page and the AI "Data handling" panel cannot disagree. Change a statement here only
 * when the system's behaviour changes.
 *
 * Certification badges stay hidden behind SHOW_CERTIFICATIONS (landing/security/certifications.ts) until
 * they are evidenced, so nothing here may claim a certification or an audit.
 */

/** How Lysp holds firm data. No hosting location is claimed publicly. */
export const HOSTING_STATEMENT =
  "Each firm's data is held in a workspace separate from every other firm's, and is not shared across firms.";

/** What that does not cover: text sent to a model leaves Lysp's hosting for the provider the firm configured. */
export const AI_PROCESSING_STATEMENT =
  "When a feature uses AI, the text it needs is sent to the model provider or deployment set in your firm's AI settings and is processed where that provider operates. The settings show which one is active and whose terms govern retention and training.";

/** Narrative text in bill checks. Matches the check catalogue. */
export const NARRATIVE_STATEMENT =
  "Bill narratives are not stored, except that findings from four narrative checks (block billing, vague narrative, internal activity and several attendees) keep an excerpt of up to 80 characters.";

/** What the retention setting removes, and what it leaves. */
export const RETENTION_STATEMENT =
  "After the retention period, line content is cleared from stored bill checks, unbilled-time lines lose timekeeper names and grades, and imported rejection logs are deleted. Findings (including those short narrative excerpts), verdicts, totals, approvals and outcomes are kept, so reports still add up. Legal holds stop removal.";

/** Model training. */
export const TRAINING_STATEMENT =
  "Lysp does not use your firm's data to train models. Whether a model provider retains or trains on what it receives is set by the agreement that governs the deployment your firm uses.";
