// An invented training catalog. All dimensions are illustrative millimetres.
const Selector = (() => {
  const families = {
    inline: { label: 'Inline driver', code: 'IN', parts: ['Driver body', 'Guide sleeve', 'Jaw', 'Bit holder', 'Feed tube'] },
    offset: { label: 'Offset driver', code: 'OF', parts: ['Offset body', 'Guide sleeve', 'Jaw', 'Pivot link', 'Feed tube'] },
    vacuum: { label: 'Vacuum pickup', code: 'VA', parts: ['Pickup body', 'Vacuum nozzle', 'Seal ring', 'Bit holder', 'Air fitting'] }
  };
  const sizes = [
    { code: 'S', shank: 3, head: 7, length: 22 },
    { code: 'M', shank: 6, head: 13, length: 46 },
    { code: 'L', shank: 9, head: 19, length: 72 }
  ];
  const samples = {
    standard: { family: 'inline', shank: 4, head: 8, length: 30, size: 'auto' },
    alternative: { family: 'offset', shank: 3, head: 6, length: 18, size: 'auto' },
    override: { family: 'vacuum', shank: 5, head: 10, length: 35, size: 'L' },
    missing: { family: 'inline', shank: 8, head: 16, length: 82, size: 'auto' }
  };
  const available = (family, code) => !(family === 'offset' && code === 'S');
  const fits = (input, size) => ['shank', 'head', 'length'].every(k => input[k] <= size[k]);

  function select(input) {
    const { family, size, shank, head, length } = input;
    if (!Object.hasOwn(families, family)) throw Error('Choose a tool family.');
    if (![shank, head, length].every(n => Number.isFinite(n) && n > 0 && n <= 999)) {
      throw Error('Enter three positive dimensions up to 999 mm.');
    }
    if (head < shank) throw Error('Head diameter must be at least the shank diameter for this demo.');
    const smallest = sizes.find(s => fits(input, s));
    if (!smallest) throw Error('No catalog match. The largest example accepts a 9 mm shank, 19 mm head and 72 mm length. Revise the inputs or request a custom design.');
    const manual = size !== 'auto';
    const chosen = manual ? sizes.find(s => s.code === size)
      : sizes.find(s => fits(input, s) && available(family, s.code));
    if (!chosen || !available(family, chosen.code)) throw Error('That size is unavailable for this family. Try automatic selection.');
    if (!fits(input, chosen)) throw Error('The selected size is too small. Choose a larger size or use automatic selection.');
    const warnings = [];
    if (manual) warnings.push('Manual size ' + size + ' selected. Check all three dimensions before continuing.');
    else if (chosen !== smallest) warnings.push('Size ' + smallest.code + ' is unavailable for this family. Review the proposed size ' + chosen.code + '.');
    const tool = families[family];
    const prefix = 'DEMO-' + tool.code + '-' + chosen.code;
    const bom = tool.parts.map((name, index) => ({
      name, id: prefix + '-0' + (index + 1), quantity: name === 'Jaw' || name === 'Seal ring' ? 2 : 1
    }));
    const name = [prefix, shank, head, length].join('-');
    return { input: { ...input }, name, chosen, warnings, bom };
  }

  // One component has two synthetic releases to make the revision decision visible.
  function records(result) {
    return result.bom.flatMap((part, i) => (i === 1 ? ['B', 'A'] : ['A']).map(revision => ({ ...part, revision })));
  }
  function matches(row, query) {
    const text = (row.id + ' ' + row.name + ' ' + row.revision).toLowerCase();
    let start = 0;
    for (const term of query.trim().toLowerCase().split('*')) {
      const pos = text.indexOf(term, start);
      if (pos < 0) return false;
      start = pos + term.length;
    }
    return true;
  }
  function validateName(value) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,59}$/.test(value)) {
      throw Error('Start with a letter or digit. Use up to 60 English letters, digits, spaces, dots, hyphens or underscores.');
    }
    return value;
  }
  function stage(result, name, picks) {
    const rows = records(result);
    const items = result.bom.map(part => {
      const record = rows.find(row => row.id === part.id && row.revision === picks[part.id]);
      if (!record) throw Error('Choose one revision for each component.');
      return record;
    });
    return { assembly: validateName(name.trim()), parameters: { ...result.input }, size: result.chosen.code,
      warnings: [...result.warnings], items };
  }
  function handoff(workspace, number) {
    if (!/^SIM-[0-9]{4,}$/.test(number)) throw Error('Create a simulated assembly number first.');
    return { simulation: true, units: 'mm', number, ...workspace,
      replacements: workspace.items.map(({ id, revision, quantity }, i) =>
        ({ slot: 'Slot ' + (i + 1), component: id, revision, instances: quantity })) };
  }
  function csv(workspace) {
    const rows = [['Assembly', 'Part ID', 'Component', 'Revision', 'Quantity'],
      ...workspace.items.map(item => [workspace.assembly, item.id, item.name, item.revision, item.quantity])];
    return rows.map(row => row.join(',')).join('\r\n') + '\r\n';
  }
  return { families, samples, select, records, matches, validateName, stage, handoff, csv };
})();
if (typeof module !== 'undefined') module.exports = Selector;
