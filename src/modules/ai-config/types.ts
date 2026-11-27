export type AiProvider = 'ANTHROPIC' | 'OPENAI' | 'GEMINI' | 'DEEPSEEK'

export interface AiProviderConfig {
  id: string
  firmUid: string
  provider: AiProvider
  displayName: string
  modelName: string
  apiKeyHint: string
  active: boolean
  lastTestedAt: string | null
  lastTestResult: 'SUCCESS' | 'FAILED' | null
  createdAt: string
  baseUrl?: string | null
  apiVersion?: string | null
  deploymentName?: string | null
  /** R10: an admin marked this endpoint as hosted by the firm; only these may serve LOCAL_ONLY clients. */
  selfHosted?: boolean
}

export interface SaveAiProviderCommand {
  provider: AiProvider
  apiKey: string
  modelName?: string
  baseUrl?: string
  apiVersion?: string
  deploymentName?: string
  selfHosted?: boolean
}

export interface AiConnectionTestResult {
  success: boolean
  message: string
  provider: AiProvider
  modelName: string
  responseTimeMs: number
}
