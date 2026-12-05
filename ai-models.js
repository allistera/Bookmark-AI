/* exported DEFAULT_AI_MODELS, resolveAIModel */

const DEFAULT_AI_MODELS = {
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-6-luna',
  gemini: 'gemini-3.5-flash-lite'
};

const LEGACY_AI_MODELS = {
  openai: {
    'gpt-4o': DEFAULT_AI_MODELS.openai,
    'gpt-4o-mini': DEFAULT_AI_MODELS.openai,
    'gpt-4': 'gpt-6.2-sol',
    'gpt-4-turbo': 'gpt-6.2-sol'
  },
  gemini: {
    'gemini-1.5-flash': DEFAULT_AI_MODELS.gemini,
    'gemini-2.5-flash': DEFAULT_AI_MODELS.gemini,
    'gemini-1.5-pro': 'gemini-4-hydrogen',
    'gemini-2.5-pro': 'gemini-4-hydrogen'
  }
};

function resolveAIModel(provider, savedModel) {
  const model = savedModel?.trim();
  const replacements = LEGACY_AI_MODELS[provider];
  if (replacements && Object.hasOwn(replacements, model)) return replacements[model];
  return model || DEFAULT_AI_MODELS[provider];
}
