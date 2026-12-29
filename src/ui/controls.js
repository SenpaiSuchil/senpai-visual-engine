import { el } from './dom.js';

const MAX_BUTTONS = 4;

/** Row of mutually exclusive buttons. Returns { node, sync(value) }. */
export function optionRow(label, options, onPick) {
  const buttons = options.map((o) => {
    const button = el('button', { type: 'button', textContent: o.label });
    button.addEventListener('click', () => onPick(o.value));
    return button;
  });
  const node = el('div', { className: 'options' }, ...buttons);
  node.setAttribute('role', 'group');
  node.setAttribute('aria-label', label);
  return {
    node,
    sync: (value) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', options[i].value === value)),
  };
}

function numberField(def, store) {
  const input = el('input', { type: 'number', id: `p-${def.id}`, min: def.min, max: def.max, step: def.step });
  // On commit, not per keystroke: half-typed numbers would be clamped under the cursor.
  input.addEventListener('change', () => {
    if (!store.set(def.id, input.value)) input.value = store.target[def.id];
  });
  const label = el('label', { textContent: def.label, htmlFor: input.id });
  return { node: el('div', { className: 'field row' }, label, input), sync: (value) => (input.value = value) };
}

function rangeField(def, store) {
  if (def.widget === 'number') return numberField(def, store);
  const input = el('input', { type: 'range', id: `p-${def.id}`, min: def.min, max: def.max, step: def.step });
  const output = el('output');
  output.htmlFor = input.id;
  const digits = Number.isInteger(def.step) ? 0 : def.step >= 0.1 ? 1 : 2;
  input.addEventListener('input', () => store.set(def.id, input.valueAsNumber));
  const label = el('label', { textContent: def.label, htmlFor: input.id });
  const top = el('div', { className: 'top' }, label, output);
  const toggle = def.bypass && el('button', { type: 'button', className: 'bypass' });
  if (toggle) {
    toggle.setAttribute('aria-label', `${def.label} on`);
    toggle.addEventListener('click', () => store.setBypass(def.id, !store.bypassed.has(def.id)));
    top.prepend(toggle);
  }
  return {
    node: el('div', { className: 'field' }, top, input),
    sync(value) {
      input.value = value;
      input.style.setProperty('--fill', `${((value - def.min) / (def.max - def.min)) * 100}%`);
      output.textContent = value.toFixed(digits);
      if (toggle) {
        const on = !store.bypassed.has(def.id);
        toggle.textContent = on ? 'ON' : 'OFF';
        toggle.setAttribute('aria-pressed', on);
        input.classList.toggle('off', !on);
      }
    },
  };
}

function selectField(def, store) {
  const select = el('select', { id: `p-${def.id}` }, ...def.options.map((o) => el('option', { value: o.value, textContent: o.label })));
  select.addEventListener('change', () => {
    store.set(def.id, select.value);
    select.blur(); // give the keyboard back to the shortcuts
  });
  const label = el('label', { textContent: def.label, htmlFor: select.id });
  return { node: el('div', { className: 'field row' }, label, select), sync: (value) => (select.value = value) };
}

function choiceField(def, store) {
  const options = def.type === 'toggle' ? [{ value: false, label: 'OFF' }, { value: true, label: 'ON' }] : def.options;
  if (def.widget === 'select' || options.length > MAX_BUTTONS) return selectField(def, store);
  const row = optionRow(def.label, options, (value) => store.set(def.id, value));
  const label = el('div', { className: 'top' }, el('span', { className: 'label', textContent: def.label }));
  return { node: el('div', { className: 'field' }, label, row.node), sync: row.sync };
}

/**
 * Builds controls for a ParamStore from its schema and keeps them in step with it.
 * Call the returned function before replacing the panel.
 * @param {string} [panel] only the parameters meant for that panel; by default, those with none
 */
export function mountParams(container, store, panel) {
  const schema = store.schema.filter((def) => def.panel === panel);
  const fields = new Map(schema.map((def) => [def.id, (def.type === 'range' ? rangeField : choiceField)(def, store)]));
  container.replaceChildren();
  let group;
  for (const def of schema) {
    if (def.group && def.group !== group) container.append(el('h3', { textContent: (group = def.group) }));
    container.append(fields.get(def.id).node);
  }
  for (const [id, field] of fields) field.sync(store.target[id]);
  return store.on('change', (id) => fields.get(id)?.sync(store.target[id]));
}
