const NEW_COMMAND_ID = 'new';
const STORAGE_KEY = 'kurage-forge.saved-commands';
const commandSelect = document.querySelector('#command-select');
const commandInput = document.querySelector('#command-value');
const commandPath = document.querySelector('#command-path');
const stdinInput = document.querySelector('#stdin-value');
const stdinPath = document.querySelector('#stdin-path');
const cwdPathInput = document.querySelector('#cwd-path');
const savedCommands = loadSavedCommands();
let selectedId = NEW_COMMAND_ID;
let currentCommand = createEmptyCommand();

function createEmptyCommand() {
  return { name: '', command: '', path: '', stdin: '', stdinPath: '', cwd: cwdPathInput.value };
}

function loadSavedCommands() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function persistSavedCommands() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCommands));
  } catch {
    // Keep the current session usable when browser storage is unavailable.
  }
}

function renderCommandOptions() {
  commandSelect.replaceChildren();
  for (const [id, command] of Object.entries(savedCommands)) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = `▤　${command.name}`;
    commandSelect.append(option);
  }
  const newOption = document.createElement('option');
  newOption.value = NEW_COMMAND_ID;
  newOption.textContent = '▤　新しいコマンド';
  commandSelect.append(newOption);
  commandSelect.value = selectedId;
}

function loadCommand(id) {
  selectedId = id;
  currentCommand = id === NEW_COMMAND_ID
    ? createEmptyCommand()
    : { ...savedCommands[id] };
  document.querySelector('.picker-title h2').textContent = id === NEW_COMMAND_ID ? '新しいコマンド' : '保存済みコマンド';
  commandInput.value = currentCommand.command || '';
  commandPath.value = currentCommand.path || '';
  commandPath.disabled = !currentCommand.path;
  stdinInput.value = currentCommand.stdin || '';
  stdinPath.value = currentCommand.stdinPath || '';
  stdinPath.disabled = !currentCommand.stdinPath;
  cwdPathInput.value = currentCommand.cwd || '';
}

function updateCurrentCommand() {
  currentCommand = {
    ...currentCommand,
    command: commandInput.value,
    path: commandPath.value,
    stdin: stdinInput.value,
    stdinPath: stdinPath.value,
    cwd: cwdPathInput.value,
  };
}

renderCommandOptions();
loadCommand(selectedId);

commandSelect.addEventListener('change', () => loadCommand(commandSelect.value));
document.querySelector('#new-command').addEventListener('click', () => {
  selectedId = NEW_COMMAND_ID;
  renderCommandOptions();
  loadCommand(selectedId);
  commandInput.focus();
});

document.querySelector('#delete-command').addEventListener('click', () => {
  if (selectedId !== NEW_COMMAND_ID) {
    delete savedCommands[selectedId];
    persistSavedCommands();
  }
  selectedId = NEW_COMMAND_ID;
  renderCommandOptions();
  loadCommand(selectedId);
});

document.querySelector('#save-command').addEventListener('click', () => {
  updateCurrentCommand();
  if (selectedId === NEW_COMMAND_ID) {
    const id = `command-${Date.now().toString(36)}`;
    const fileName = currentCommand.path.split(/[\\/]/).pop();
    const name = fileName || `コマンド ${Object.keys(savedCommands).length + 1}`;
    savedCommands[id] = { ...currentCommand, name };
    selectedId = id;
  } else {
    savedCommands[selectedId] = { ...currentCommand };
  }
  persistSavedCommands();
  renderCommandOptions();
  loadCommand(selectedId);
});

document.querySelectorAll('input, textarea').forEach((input) => {
  input.addEventListener('input', updateCurrentCommand);
});

document.querySelector('#run-command').addEventListener('click', () => {
  document.querySelector('#result-panel').classList.remove('hidden');
  document.querySelector('#result-content').classList.remove('hidden');
});

document.querySelectorAll('.copy-button[data-copy]').forEach((button) => button.addEventListener('click', async () => {
  const originalText = 'コピー';
  try {
    await navigator.clipboard.writeText(document.querySelector(`#${button.dataset.copy}`).value ?? document.querySelector(`#${button.dataset.copy}`).textContent);
    button.textContent = 'コピー済み';
    setTimeout(() => { button.textContent = originalText; }, 1200);
  } catch {
    button.textContent = originalText;
  }
}));

function getTextareaHeightMetrics(textarea) {
  const style = getComputedStyle(textarea);
  const fontSize = Number.parseFloat(style.fontSize) || 14;
  const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.4;
  const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
  const border = Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth);
  const isOutput = textarea.classList.contains('output-textarea');
  return {
    lineHeight,
    padding,
    border,
    min: Math.max(42, Math.ceil(lineHeight + padding + border)),
    default: Math.ceil(lineHeight * 5 + padding + border),
    max: Math.ceil(lineHeight * (isOutput ? 10 : 5) + padding + border),
  };
}

function isTextareaResizeShortcutEnabled(textarea) {
  if (textarea.disabled) return false;
  if (!textarea.readOnly) return true;
  return textarea.classList.contains('output-textarea') && textarea.value.length > 0;
}

document.querySelectorAll('textarea').forEach((textarea) => {
  if (isTextareaResizeShortcutEnabled(textarea)) textarea.setAttribute('aria-keyshortcuts', 'Control+Shift+ArrowUp Control+Shift+ArrowDown');
  const heightMetrics = getTextareaHeightMetrics(textarea);
  if (textarea.classList.contains('output-textarea')) {
    textarea.style.height = `${heightMetrics.default}px`;
  }
  textarea.style.maxHeight = `${heightMetrics.max}px`;
  textarea.addEventListener('keydown', (event) => {
    if (!event.ctrlKey || !event.shiftKey || event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    if (!isTextareaResizeShortcutEnabled(textarea)) return;
    event.preventDefault();
    const currentHeight = textarea.getBoundingClientRect().height;
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const { min, max } = getTextareaHeightMetrics(textarea);
    const nextHeight = Math.max(min, Math.min(max, currentHeight + direction * 40));
    textarea.style.height = `${nextHeight}px`;
  });
});

document.querySelectorAll('.browse-button').forEach((button) => button.addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.addEventListener('change', () => {
    const selectedFile = input.files?.[0];
    if (!selectedFile) return;
    const nameField = document.querySelector(`#${button.dataset.target}`);
    nameField.value = selectedFile.name;
    nameField.disabled = false;
  });
  input.click();
}));

function updateOutputTextarea(output) {
  const isEmpty = output.value.length === 0;
  output.classList.toggle('empty-output', isEmpty);
  output.style.height = '';
  const { border, max, default: defaultHeight } = getTextareaHeightMetrics(output);
  const contentHeight = output.scrollHeight + border;
  output.style.height = `${Math.max(defaultHeight, Math.min(max, contentHeight))}px`;
  const copyButton = document.querySelector(`[data-copy="${output.id}"]`);
  if (copyButton) copyButton.disabled = isEmpty;
  if (isTextareaResizeShortcutEnabled(output)) output.setAttribute('aria-keyshortcuts', 'Control+Shift+ArrowUp Control+Shift+ArrowDown');
  else output.removeAttribute('aria-keyshortcuts');
}

document.querySelectorAll('.output-textarea').forEach((output) => {
  updateOutputTextarea(output);
  output.addEventListener('input', () => updateOutputTextarea(output));
});

document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') document.querySelector('#run-command').click();
});
