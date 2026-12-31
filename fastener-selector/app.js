'use strict';
const $ = id => document.getElementById(id);
const form = $('inputs');
const steps = [...document.querySelectorAll('nav button')];
const titles = ['Configure a tool', 'Review catalog records', 'Confirm the workspace', 'Inspect the CAD handoff'];
let result, workspace, plan, number, current, picks, assembly, serial = 0;
for (const [key, family] of Object.entries(Selector.families)) {
  $('family').add(new Option(family.label, key));
}

function showStep(step) {
  current = step;
  $('error').hidden = true;
  $('selection').hidden = step !== 0;
  $('later').hidden = step === 0;
  $('title').textContent = titles[step];
  steps.forEach((button, i) => {
    button.disabled = i > step;
    if (step === i) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  $('actions').replaceChildren();
  if (step) $('title').focus();
}

function action(text, handler, secondary = false) {
  const button = document.createElement('button');
  button.textContent = text;
  if (secondary) button.className = 'secondary';
  button.onclick = () => {
    $('error').hidden = true;
    try { handler(); }
    catch (err) {
      $('error').textContent = err.message;
      $('error').hidden = false;
    }
  };
  $('actions').append(button);
  return button;
}

const sketches = {
  body: 'M5 9h10V5h22v4h11v14H37v4H15v-4H5ZM15 9v14M37 9v14M22 5v22M5 13h43v6H5Z',
  sleeve: 'M8 4h8v4h27l5 4v8l-5 4H16v4H8ZM16 8v16M8 13h40v6H8Z',
  jaw: 'M5 5h26l13 6v3H28l-7-3H5ZM5 27h26l13-6v-3H28l-7 3H5ZM11 5v6m0 10v6',
  ring: 'M40 16a14 14 0 1 1-28 0 14 14 0 1 1 28 0M34 16a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  holder: 'M4 10h11V6h14v4h13l6 6-6 6H29v4H15v-4H4ZM15 10v12m14-12v12M4 14h20v4H4Z',
  tube: 'M5 9h36a6 7 0 1 1 0 14H5ZM41 9a6 7 0 1 0 0 14M5 13h29M5 19h29',
  pivot: 'M12 7h28a9 9 0 1 1 0 18H12a9 9 0 1 1 0-18M16 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M44 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
};
function sketch(name, i) {
  const key = ({ 'Seal ring': 'ring', 'Pivot link': 'pivot', 'Air fitting': 'holder' })[name]
    || ['body', 'sleeve', 'jaw', 'holder', 'tube'][i];
  return `<svg class="part" viewBox="0 0 52 32" aria-hidden="true"><path d="${sketches[key]}"/></svg>`;
}

function clearSelection() {
  result = workspace = plan = number = null;
  picks = {};
  $('later').replaceChildren();
  showStep(0);
  $('preview').innerHTML = '<h2>Bill of materials</h2><p>Run selection to update the preview.</p>';
}

function run() {
  clearSelection();
  const input = Object.fromEntries(new FormData(form));
  for (const key of ['shank', 'head', 'length']) input[key] = Number(input[key]);
  try {
    result = Selector.select(input);
  } catch (err) {
    $('preview').innerHTML = '<h2>Bill of materials</h2><p class="notice" role="alert"></p>';
    $('preview').lastChild.textContent = err.message;
    return;
  }
  assembly = result.name;
  for (const item of result.bom) picks[item.id] = 'A';
  delete picks[result.bom[1].id];
  preview();
}

function preview() {
  showStep(0);
  const { chosen, warnings, input, bom } = result;
  $('preview').innerHTML = `
    <div class="row"><h2>Bill of materials</h2>
      ${warnings.length ? '<strong class="warn">Review required</strong>' : '<strong class="ok">✓ Matched</strong>'}
    </div>
    <div class="summary">
      <span><b>Size</b> ${chosen.code}</span><span><b>Limits</b> ${chosen.shank} / ${chosen.head} / ${chosen.length} mm</span>
      <span><b>Family</b> ${Selector.families[input.family].label}</span>
    </div>
    ${warnings.length ? `<label class="notice"><input id="accept" type="checkbox"> ${warnings[0]} I accept this size.</label>` : ''}
    <div class="scroll"><table><thead><tr><th>Part</th><th>Component</th><th>Part ID</th><th>Qty</th></tr></thead>
      <tbody>${bom.map((part, i) => `<tr><td>${sketch(part.name, i)}</td><td>${part.name}</td>
        <td><code>${part.id}</code></td><td>${part.quantity}</td></tr>`).join('')}</tbody>
    </table></div>
    <label class="name">Assembly name<input type="text" maxlength="60" id="assembly"></label>`;
  $('assembly').value = assembly;
  $('assembly').oninput = () => { workspace = plan = number = null; };
  action('Review catalog →', () => {
    if ($('accept') && !$('accept').checked) throw Error('Review and accept the size warning first.');
    assembly = Selector.validateName($('assembly').value.trim());
    catalog();
  });
}

function catalog() {
  showStep(1);
  const rows = Selector.records(result);
  $('later').innerHTML = `<div class="row"><h2>Simulated PLM catalog</h2><strong id="count"></strong></div>
    <p>Choose one revision per component for <b>${assembly}</b>. Single matches are preselected.</p>
    <label class="search">Search by part ID or name<input type="search" id="query" placeholder="Try DEMO*02"></label>
    <div class="scroll"><table><thead><tr><th>Use</th><th>Component</th><th>Part ID</th><th>Revision</th></tr></thead>
    <tbody>${rows.map(row => `<tr><td><input type="radio" name="${row.id}" value="${row.revision}"
      aria-label="${row.name} revision ${row.revision}" ${picks[row.id] === row.revision ? 'checked' : ''}></td>
      <td>${row.name}</td><td><code>${row.id}</code></td><td>${row.revision}</td></tr>`).join('')}</tbody></table></div>
    <p id="empty" hidden>No records found. Clear the search to see all candidates.</p>`;
  const count = () => { $('count').textContent = Object.keys(picks).length + ' of ' + result.bom.length + ' selected'; };
  count();
  $('later').querySelectorAll('input[type=radio]').forEach(button => {
    button.onchange = () => {
      picks[button.name] = button.value;
      workspace = plan = number = null;
      count();
    };
  });
  $('query').oninput = () => {
    let visible = 0;
    $('later').querySelectorAll('tbody tr').forEach((tr, i) => {
      tr.hidden = !Selector.matches(rows[i], $('query').value);
      if (!tr.hidden) visible++;
    });
    $('empty').hidden = visible > 0;
  };
  action('Back', preview, true);
  action('Add to workspace →', () => {
    workspace = Selector.stage(result, assembly, picks);
    review();
  });
}

function download(filename, type, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function review() {
  showStep(2);
  $('later').innerHTML = `<div class="row"><h2>${workspace.assembly}</h2><strong class="ok">${number || 'Staged'}</strong></div>
    <p>${number ? 'Review the staged revisions before simulating component replacement.' :
      'Check the revisions, then assign a local demo number. No record will be sent to Windchill.'}</p>
    <div class="scroll"><table><thead><tr><th>Component</th><th>Part ID</th><th>Revision</th><th>Qty</th></tr></thead>
    <tbody>${workspace.items.map(item => `<tr><td>${item.name}</td><td><code>${item.id}</code></td><td>${item.revision}</td><td>${item.quantity}</td></tr>`).join('')}</tbody></table></div>`;
  action('Back', catalog, true);
  action('Export BOM (CSV)', () => download('demo-bom.csv', 'text/csv', Selector.csv(workspace)), true);
  if (!number) action('Create demo number', () => {
    number = 'SIM-' + String(++serial).padStart(4, '0');
    review();
  });
  else action('Simulate CAD handoff →', () => {
    plan = Selector.handoff(workspace, number);
    finish();
  });
}

function finish() {
  showStep(3);
  $('later').innerHTML = `<div class="row"><h2>${plan.number} · ${plan.assembly}</h2><strong class="ok">✓ Simulated</strong></div>
    <p>Template replacement plan for ${plan.items.reduce((n, item) => n + item.quantity, 0)} instances. No CAD files were opened or modified.</p>
    <div class="scroll"><table><thead><tr><th>Template</th><th>Replacement</th><th>Revision</th><th>Instances</th></tr></thead>
    <tbody>${plan.replacements.map(row => `<tr><td>${row.slot}</td><td><code>${row.component}</code></td><td>${row.revision}</td><td>${row.instances}</td></tr>`).join('')}</tbody></table></div>`;
  action('Back', review, true);
  action('Export plan (JSON)', () => download(number + '.json', 'application/json', JSON.stringify(plan, null, 2)));
}

function load(key) {
  $('example').value = key;
  for (const [name, value] of Object.entries(Selector.samples[key])) form.elements.namedItem(name).value = value;
  run();
}
steps.forEach((button, i) => {
  button.onclick = () => { if (i < current) [preview, catalog, review][i](); };
});
form.oninput = () => { $('example').value = 'custom'; clearSelection(); };
form.onsubmit = event => { event.preventDefault(); run(); };
$('example').onchange = () => load($('example').value);
$('reset').onclick = () => load('standard');
load('standard');
