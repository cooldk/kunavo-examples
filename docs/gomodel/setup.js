'use strict';
// Chat IDs in the 2026-12-22 public pricing feed. Only these literal IDs enter the YAML.
const ids = [
  "claude-haiku-4-5",
  "claude-sonnet-4-6",
  "claude-fable-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
  "claude-haiku-5-5",
  "claude-opus-4-6",
  "claude-opus-4-7",
  "claude-opus-4-8",
  "claude-opus-5",
  "claude-opus-5-5",
  "claude-sonnet-5",
  "claude-sonnet-5-5",
  "gpt-5-5",
  "gpt-5-6-sol",
  "gpt-5-6-terra",
  "gpt-6-1-sol",
  "gpt-6-1-terra",
  "gpt-6-2-astra",
  "gpt-6-2-sol",
  "gpt-6-astra",
  "gpt-6-luna",
  "gpt-6-sol"
];
const get = id => document.getElementById(id);
const prefix = get('yaml').textContent.split('      - ')[0];
let nativeMode = false;
const choices = ids.map((id, index) => {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = index < 2;
  box.value = id;
  box.addEventListener('change', update);
  label.append(box, document.createTextNode(id));
  get('choices').append(label);
  return box;
});
function update() {
  const selected = choices.filter(c => c.checked).map(c => c.value);
  if (!selected.length) {
    choices[0].checked = true;
    selected.push(ids[0]);
  }
  for (const c of choices) c.disabled = c.checked && selected.length === 1;
  get('count').textContent = selected.length + ' selected';
  const config = nativeMode ? prefix.replace('type: openai', 'type: kunavo') : prefix;
  get('yaml').textContent = config + selected.map(id => '      - ' + id).join('\n');
  get('expected').textContent = selected.map(id => 'kunavo/' + id).join('\n');
  get('client-id').textContent = get('model').textContent = 'kunavo/' + selected[0];
  get('upstream-id').textContent = selected[0];
}
function selectBuild(native) {
  nativeMode = native;
  get('released').setAttribute('aria-pressed', String(!native));
  get('native').setAttribute('aria-pressed', String(native));
  get('selection').textContent = native
    ? 'Native build only. The Kunavo adapter filters media during discovery. The allowlist keeps this example limited to your selected IDs.'
    : 'Released v0.2.15 uses the OpenAI adapter. The provider name still supplies the kunavo/ prefix in the client.';
  update();
}
get('released').addEventListener('click', () => selectBuild(false));
get('native').addEventListener('click', () => selectBuild(true));
selectBuild(false);
get('build').hidden = false;
get('reset').addEventListener('click', () => {
  choices.forEach((choice, i) => { choice.checked = i < 2; });
  update();
});
update();
get('builder').hidden = false;
let timer;
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const code = get(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(code.textContent);
      get('status').textContent = button.dataset.copy === 'yaml' ? 'YAML copied' : 'Command copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      get('status').textContent = 'Text selected. Use your device’s Copy action.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { get('status').textContent = ''; }, 3100);
  });
}
