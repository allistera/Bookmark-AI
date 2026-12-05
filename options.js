/* global DEFAULT_AI_MODELS, resolveAIModel */

// Default settings
const DEFAULT_SETTINGS = {
  aiProvider: 'anthropic',
  anthropicApiKey: '',
  openaiApiKey: '',
  openaiModel: DEFAULT_AI_MODELS.openai,
  openrouterApiKey: '',
  openrouterModel: '',
  geminiApiKey: '',
  geminiModel: DEFAULT_AI_MODELS.gemini,
  instapaperUsername: '',
  instapaperPassword: '',
  todoistApiToken: '',
  instapaperEnabled: true,
  todoistEnabled: false,
  thingsEnabled: false,
  domainRules: [],
  readwiseEnabled: false,
  readwiseAccessToken: '',
  raindropEnabled: false,
  raindropAccessToken: '',
  healthCheckEnabled: false,
  healthCheckInterval: 'weekly',
  healthCheckStaleDays: 365,
  healthCheckTypes: { dead: true, domainGone: true, redirects: true, stale: true, titleChanged: true },
  healthCheckRunOnOpen: true,
  instapaperCheckedByDefault: true,
  todoistCheckedByDefault: false,
  thingsCheckedByDefault: false,
  readwiseCheckedByDefault: false,
  raindropCheckedByDefault: false
};

let currentProvider = 'anthropic';
let domainRules = [];

// Load saved settings on page load
document.addEventListener('DOMContentLoaded', () => {
  // Navigation tab switching
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
      document.querySelectorAll('.settings-section').forEach(sec => sec.classList.remove('active'));
      item.classList.add('active');
      document.getElementById(item.dataset.section).classList.add('active');
    });
  });

  // Health check interval tabs
  document.querySelectorAll('.interval-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.interval-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      triggerAutoSave();
    });
  });

  document.getElementById('healthCheckEnabled').addEventListener('change', () => {
    const enabled = document.getElementById('healthCheckEnabled').checked;
    document.getElementById('intervalGroup').style.opacity = enabled ? '1' : '0.4';
    document.getElementById('staleGroup').style.opacity = enabled ? '1' : '0.4';
    document.getElementById('checkTypesGroup').style.opacity = enabled ? '1' : '0.4';
  });

  const dependencyPairs = [
    ['instapaperEnabled', 'instapaperCheckedByDefaultGroup'],
    ['todoistEnabled', 'todoistCheckedByDefaultGroup'],
    ['thingsEnabled', 'thingsCheckedByDefaultGroup'],
    ['readwiseEnabled', 'readwiseCheckedByDefaultGroup'],
    ['raindropEnabled', 'raindropCheckedByDefaultGroup']
  ];
  dependencyPairs.forEach(([enabledId]) => {
    const enabledInput = document.getElementById(enabledId);
    if (enabledInput) {
      enabledInput.addEventListener('change', () => {
        syncToggleDependencies();
      });
    }
  });

  loadSettings();

  // Provider tab switching
  document.querySelectorAll('.provider-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentProvider = tab.dataset.provider;
      updateProviderUI(currentProvider);
      triggerAutoSave();
    });
  });

  document.getElementById('loadModelsBtn').addEventListener('click', () => loadOpenRouterModels());

  document.getElementById('addRuleBtn').addEventListener('click', async () => {
    const domain = document.getElementById('newRuleDomain').value.trim();
    const folder = document.getElementById('newRuleFolder').value.trim();
    if (!domain || !folder) return;
    domainRules.push({ domain, folder });
    renderDomainRules();
    document.getElementById('newRuleDomain').value = '';
    document.getElementById('newRuleFolder').value = '';
    await saveSettings(); // Save immediately when a rule is added
  });

  // Debounced auto-save triggers on form changes
  const form = document.getElementById('settingsForm');
  form.addEventListener('input', (e) => {
    if (e.target.type === 'password' || e.target.type === 'text' || e.target.tagName === 'TEXTAREA') {
      triggerAutoSave();
    }
  });
  form.addEventListener('change', (e) => {
    // Only trigger auto-save if it's not a text input (since input event handles that)
    if (e.target.type !== 'password' && e.target.type !== 'text' && e.target.tagName !== 'TEXTAREA') {
      triggerAutoSave();
    }
  });

  form.addEventListener('submit', (e) => {
    if (e && e.preventDefault) e.preventDefault();
    saveSettings();
  });
});

let autoSaveTimeout = null;
function triggerAutoSave() {
  showStatus('Saving changes...', 'loading');
  clearTimeout(autoSaveTimeout);
  autoSaveTimeout = setTimeout(async () => {
    await saveSettings();
  }, 1200);
}

function updateProviderUI(provider) {
  document.querySelectorAll('.provider-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.provider === provider);
  });
  document.getElementById('anthropicSection').style.display = provider === 'anthropic' ? 'block' : 'none';
  document.getElementById('openaiSection').style.display = provider === 'openai' ? 'block' : 'none';
  document.getElementById('openrouterSection').style.display = provider === 'openrouter' ? 'block' : 'none';
  document.getElementById('geminiSection').style.display = provider === 'gemini' ? 'block' : 'none';

  const providerNames = {
    anthropic: 'Anthropic Claude',
    openai: 'OpenAI ChatGPT',
    openrouter: 'OpenRouter',
    gemini: 'Google Gemini'
  };
  const badge = document.getElementById('activeProviderBadge');
  if (badge) {
    badge.textContent = providerNames[provider] || provider;
  }
}

function renderDomainRules() {
  const list = document.getElementById('domainRulesList');
  list.textContent = '';
  if (domainRules.length === 0) return;
  domainRules.forEach((rule, idx) => {
    const item = document.createElement('div');
    item.className = 'rule-item';

    const domainEl = document.createElement('span');
    domainEl.className = 'rule-domain';
    domainEl.textContent = rule.domain;

    const arrow = document.createElement('span');
    arrow.className = 'rule-arrow';
    arrow.textContent = '→';

    const folderEl = document.createElement('span');
    folderEl.className = 'rule-folder';
    folderEl.textContent = rule.folder;

    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn-remove';
    removeBtn.textContent = '×';
    removeBtn.title = 'Remove rule';
    removeBtn.addEventListener('click', async () => {
      domainRules.splice(idx, 1);
      renderDomainRules();
      await saveSettings(); // Save immediately when a rule is removed
    });

    item.appendChild(domainEl);
    item.appendChild(arrow);
    item.appendChild(folderEl);
    item.appendChild(removeBtn);
    list.appendChild(item);
  });
}

async function loadSettings() {
  try {
    const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);

    currentProvider = settings.aiProvider || 'anthropic';
    updateProviderUI(currentProvider);

    document.getElementById('anthropicApiKey').value = settings.anthropicApiKey;
    document.getElementById('openaiApiKey').value = settings.openaiApiKey;
    setSelectValue(document.getElementById('openaiModel'), resolveAIModel('openai', settings.openaiModel));
    document.getElementById('openrouterApiKey').value = settings.openrouterApiKey;
    // Seed the saved model before the (network-dependent) model list loads, so an
    // auto-save that fires while offline doesn't persist an empty selection.
    setSelectValue(document.getElementById('openrouterModel'), settings.openrouterModel);
    document.getElementById('geminiApiKey').value = settings.geminiApiKey || '';
    setSelectValue(document.getElementById('geminiModel'), resolveAIModel('gemini', settings.geminiModel));
    document.getElementById('instapaperUsername').value = settings.instapaperUsername;
    document.getElementById('instapaperPassword').value = settings.instapaperPassword;
    document.getElementById('todoistApiToken').value = settings.todoistApiToken;
    document.getElementById('instapaperEnabled').checked = settings.instapaperEnabled !== false;
    document.getElementById('todoistEnabled').checked = settings.todoistEnabled !== false;
    document.getElementById('thingsEnabled').checked = settings.thingsEnabled !== false;
    document.getElementById('readwiseEnabled').checked = settings.readwiseEnabled === true;
    document.getElementById('readwiseAccessToken').value = settings.readwiseAccessToken;
    document.getElementById('raindropEnabled').checked = settings.raindropEnabled === true;
    document.getElementById('raindropAccessToken').value = settings.raindropAccessToken;
    document.getElementById('instapaperCheckedByDefault').checked = settings.instapaperCheckedByDefault !== false;
    document.getElementById('todoistCheckedByDefault').checked = settings.todoistCheckedByDefault === true;
    document.getElementById('thingsCheckedByDefault').checked = settings.thingsCheckedByDefault === true;
    document.getElementById('readwiseCheckedByDefault').checked = settings.readwiseCheckedByDefault === true;
    document.getElementById('raindropCheckedByDefault').checked = settings.raindropCheckedByDefault === true;

    document.getElementById('healthCheckEnabled').checked = settings.healthCheckEnabled === true;
    document.getElementById('healthCheckStaleDays').value = settings.healthCheckStaleDays || 365;
    document.querySelectorAll('.interval-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.interval === (settings.healthCheckInterval || 'weekly'));
    });

    // trigger initial visibility
    const enabled = settings.healthCheckEnabled === true;
    document.getElementById('intervalGroup').style.opacity = enabled ? '1' : '0.4';
    document.getElementById('staleGroup').style.opacity = enabled ? '1' : '0.4';
    document.getElementById('checkTypesGroup').style.opacity = enabled ? '1' : '0.4';

    const types = settings.healthCheckTypes || DEFAULT_SETTINGS.healthCheckTypes;
    document.getElementById('checkDead').checked = types.dead !== false;
    document.getElementById('checkDomainGone').checked = types.domainGone !== false;
    document.getElementById('checkRedirects').checked = types.redirects !== false;
    document.getElementById('checkStale').checked = types.stale !== false;
    document.getElementById('checkTitleChanged').checked = types.titleChanged !== false;
    document.getElementById('healthCheckRunOnOpen').checked = settings.healthCheckRunOnOpen !== false;

    domainRules = Array.isArray(settings.domainRules) ? settings.domainRules : [];
    renderDomainRules();

    syncToggleDependencies();

    // If an OpenRouter model was previously saved, load the model list and pre-select it
    if (settings.openrouterApiKey && settings.openrouterModel) {
      await loadOpenRouterModels(settings.openrouterModel);
    }
  } catch (error) {
    console.error('Error loading settings:', error);
    showStatus('Error loading settings', 'error');
  }
}

async function loadOpenRouterModels(preselectedModel = null) {
  const apiKey = document.getElementById('openrouterApiKey').value.trim();
  const select = document.getElementById('openrouterModel');
  const btn = document.getElementById('loadModelsBtn');

  btn.textContent = 'Loading...';
  btn.disabled = true;
  select.disabled = true;

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const response = await fetch('https://openrouter.ai/api/v1/models', { headers });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const models = data.data || [];

    // Sort models by name
    models.sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id));

    const currentValue = preselectedModel || select.value;
    select.textContent = '';
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Select a model...';
    select.appendChild(defaultOption);

    for (const model of models) {
      const option = document.createElement('option');
      option.value = model.id;
      option.textContent = model.name || model.id;
      select.appendChild(option);
    }
    // Keeps the saved model selected even if it no longer appears in the list.
    if (currentValue) setSelectValue(select, currentValue);

    showStatus(`Loaded ${models.length} models`, 'success');
    setTimeout(hideStatus, 3000);
  } catch (error) {
    showStatus('Error loading models: ' + error.message, 'error');
  } finally {
    btn.textContent = 'Load Models';
    btn.disabled = false;
    select.disabled = false;
  }
}

async function saveSettings(event = null) {
  if (event && event.preventDefault) {
    event.preventDefault();
  }

  const anthropicApiKey = document.getElementById('anthropicApiKey').value.trim();
  const openaiApiKey = document.getElementById('openaiApiKey').value.trim();
  const openaiModel = document.getElementById('openaiModel').value;
  const openrouterApiKey = document.getElementById('openrouterApiKey').value.trim();
  const openrouterModel = document.getElementById('openrouterModel').value;
  const geminiApiKey = document.getElementById('geminiApiKey').value.trim();
  const geminiModel = document.getElementById('geminiModel').value;
  const instapaperUsername = document.getElementById('instapaperUsername').value.trim();
  const instapaperPassword = document.getElementById('instapaperPassword').value;
  const todoistApiToken = document.getElementById('todoistApiToken').value.trim();

  // Validate based on selected provider (only flag format errors if keys are not empty)
  if (currentProvider === 'anthropic') {
    if (anthropicApiKey && !anthropicApiKey.startsWith('sk-ant-')) {
      showStatus('Anthropic API key should start with "sk-ant-"', 'error');
      return;
    }
  } else if (currentProvider === 'openai') {
    if (openaiApiKey && !openaiApiKey.startsWith('sk-')) {
      showStatus('OpenAI API key should start with "sk-"', 'error');
      return;
    }
  } else if (currentProvider === 'openrouter') {
    if (openrouterApiKey && !openrouterModel) {
      showStatus('Please select an OpenRouter model', 'error');
      return;
    }
  } else if (currentProvider === 'gemini') {
    if (geminiApiKey && !geminiApiKey.startsWith('AIzaSy')) {
      showStatus('Gemini API key should start with "AIzaSy"', 'error');
      return;
    }
  }

  const instapaperEnabled = document.getElementById('instapaperEnabled').checked;
  const todoistEnabled = document.getElementById('todoistEnabled').checked;
  const thingsEnabled = document.getElementById('thingsEnabled').checked;
  const readwiseEnabled = document.getElementById('readwiseEnabled').checked;
  const readwiseAccessToken = document.getElementById('readwiseAccessToken').value.trim();
  const raindropEnabled = document.getElementById('raindropEnabled').checked;
  const raindropAccessToken = document.getElementById('raindropAccessToken').value.trim();
  const instapaperCheckedByDefault = document.getElementById('instapaperCheckedByDefault').checked;
  const todoistCheckedByDefault = document.getElementById('todoistCheckedByDefault').checked;
  const thingsCheckedByDefault = document.getElementById('thingsCheckedByDefault').checked;
  const readwiseCheckedByDefault = document.getElementById('readwiseCheckedByDefault').checked;
  const raindropCheckedByDefault = document.getElementById('raindropCheckedByDefault').checked;
  const healthCheckEnabled = document.getElementById('healthCheckEnabled').checked;
  const healthCheckStaleDays = parseInt(document.getElementById('healthCheckStaleDays').value, 10) || 365;
  const activeTab = document.querySelector('.interval-tab.active');
  const healthCheckInterval = activeTab ? activeTab.dataset.interval : 'weekly';
  const healthCheckTypes = {
    dead: document.getElementById('checkDead').checked,
    domainGone: document.getElementById('checkDomainGone').checked,
    redirects: document.getElementById('checkRedirects').checked,
    stale: document.getElementById('checkStale').checked,
    titleChanged: document.getElementById('checkTitleChanged').checked
  };
  const healthCheckRunOnOpen = document.getElementById('healthCheckRunOnOpen').checked;

  try {
    await chrome.storage.sync.set({
      aiProvider: currentProvider,
      anthropicApiKey,
      openaiApiKey,
      openaiModel,
      openrouterApiKey,
      openrouterModel,
      geminiApiKey,
      geminiModel,
      instapaperUsername,
      instapaperPassword,
      todoistApiToken,
      instapaperEnabled,
      todoistEnabled,
      thingsEnabled,
      domainRules,
      readwiseEnabled,
      readwiseAccessToken,
      raindropEnabled,
      raindropAccessToken,
      instapaperCheckedByDefault,
      todoistCheckedByDefault,
      thingsCheckedByDefault,
      readwiseCheckedByDefault,
      raindropCheckedByDefault,
      healthCheckEnabled,
      healthCheckInterval,
      healthCheckStaleDays,
      healthCheckTypes,
      healthCheckRunOnOpen
    });

    // Also set the alarm in background for health checks
    if (chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'setupHealthCheckAlarm' }).catch(() => {});
    }

    showStatus('Settings saved successfully!', 'success');
    setTimeout(hideStatus, 3000);
  } catch (error) {
    console.error('Error saving settings:', error);
    showStatus('Error saving settings: ' + error.message, 'error');
  }
}



/**
 * Selects `value` in a <select>, adding it as an option if it isn't listed. Setting
 * `.value` to an unknown option silently leaves nothing selected, and the next
 * auto-save would then overwrite the stored setting with an empty string.
 */
function setSelectValue(select, value) {
  if (!value) return;
  if (![...select.options].some(opt => opt.value === value)) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  }
  select.value = value;
}

function showStatus(message, type) {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = message;
  statusDiv.className = `status ${type} visible`;
}

function hideStatus() {
  const statusDiv = document.getElementById('status');
  statusDiv.classList.remove('visible');
}

function syncToggleDependencies() {
  const dependencyPairs = [
    ['instapaperEnabled', 'instapaperCheckedByDefaultGroup'],
    ['todoistEnabled', 'todoistCheckedByDefaultGroup'],
    ['thingsEnabled', 'thingsCheckedByDefaultGroup'],
    ['readwiseEnabled', 'readwiseCheckedByDefaultGroup'],
    ['raindropEnabled', 'raindropCheckedByDefaultGroup']
  ];
  dependencyPairs.forEach(([enabledId, dependentGroupId]) => {
    const enabledInput = document.getElementById(enabledId);
    const dependentGroup = document.getElementById(dependentGroupId);
    if (enabledInput && dependentGroup) {
      const isChecked = enabledInput.checked;
      dependentGroup.style.opacity = isChecked ? '1' : '0.4';
      const checkbox = dependentGroup.querySelector('input[type="checkbox"]');
      if (checkbox) {
        checkbox.disabled = !isChecked;
      }
    }
  });
}
