import type {
  CustomPage,
  CustomPageBlock,
  CustomPageSection,
  CustomPageTemplate,
} from '../../api/settings';

function id(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function block(partial: Omit<CustomPageBlock, 'id'> & { id?: string }): CustomPageBlock {
  return { id: partial.id ?? id('b'), ...partial };
}

function section(title: string, blocks: CustomPageBlock[]): CustomPageSection {
  return { id: id('sec'), title, blocks };
}

/** Starter sections for each custom-page template. */
export function sectionsForTemplate(template: CustomPageTemplate): CustomPageSection[] {
  switch (template) {
    case 'finances':
      return [
        section('Accounts', [
          block({
            type: 'amount',
            title: 'Balances',
            amounts: [
              { id: id('a'), label: 'Checking', amount: 0, kind: 'income' },
              { id: id('a'), label: 'Savings', amount: 0, kind: 'budget' },
            ],
          }),
          block({
            type: 'table',
            title: 'Accounts',
            rows: [
              { id: id('r'), key: 'Checking', value: '' },
              { id: id('r'), key: 'Investments', value: '' },
            ],
          }),
        ]),
        section('This month', [
          block({
            type: 'checklist',
            title: 'Money tasks',
            items: [
              { id: id('i'), text: 'Review subscriptions', done: false },
              { id: id('i'), text: 'Pay bills', done: false },
            ],
          }),
          block({ type: 'coinJar', title: 'Coin jar' }),
          block({ type: 'notes', title: 'Notes', notes: '' }),
        ]),
      ];
    case 'shopping':
      return [
        section('List', [
          block({
            type: 'checklist',
            title: 'Shopping list',
            items: [
              { id: id('i'), text: '', done: false },
              { id: id('i'), text: '', done: false },
            ],
          }),
        ]),
        section('Stores', [
          block({ type: 'links', title: 'Stores & links', links: [{ id: id('l'), label: '', url: '' }] }),
          block({ type: 'notes', title: 'Notes', notes: '' }),
        ]),
      ];
    case 'medication':
      return [
        section('Schedule', [
          block({
            type: 'reminders',
            title: 'Doses & reminders',
            reminders: [
              { id: id('m'), text: 'Morning dose', when: '08:00', done: false },
              { id: id('m'), text: 'Evening dose', when: '20:00', done: false },
            ],
          }),
        ]),
        section('Details', [
          block({ type: 'table', title: 'Medications', rows: [{ id: id('r'), key: 'Name', value: 'Dose / notes' }] }),
          block({ type: 'notes', title: 'Doctor notes', notes: '' }),
        ]),
      ];
    case 'business':
      return [
        section('Concept', [
          block({ type: 'notes', title: 'The idea', notes: '' }),
          block({
            type: 'tile',
            title: 'Focus tiles',
            tiles: [
              { id: id('t'), label: 'Audience', color: '#5b8def', emoji: '👥' },
              { id: id('t'), label: 'MVP', color: '#3eb89f', emoji: '🚀' },
            ],
          }),
        ]),
        section('Next steps', [
          block({
            type: 'checklist',
            title: 'Next steps',
            items: [
              { id: id('i'), text: 'Validate the problem', done: false },
              { id: id('i'), text: 'Sketch an MVP', done: false },
            ],
          }),
          block({ type: 'links', title: 'Research & links', links: [{ id: id('l'), label: '', url: '' }] }),
        ]),
      ];
    case 'blank':
    default:
      return [section('Main', [block({ type: 'notes', title: 'Notes', notes: '' })])];
  }
}

/** @deprecated Prefer sectionsForTemplate — kept for migration. */
export function blocksForTemplate(template: CustomPageTemplate): CustomPageBlock[] {
  return sectionsForTemplate(template).flatMap((s) => s.blocks);
}

export function createCustomPage(template: CustomPageTemplate, overrides?: Partial<CustomPage>): CustomPage {
  const meta: Record<CustomPageTemplate, { title: string; icon: string }> = {
    blank: { title: 'New page', icon: '📄' },
    finances: { title: 'Finances', icon: '💰' },
    shopping: { title: 'Shopping', icon: '🛒' },
    medication: { title: 'Medication', icon: '💊' },
    business: { title: 'Business Ideas', icon: '💡' },
  };
  const now = new Date().toISOString();
  const base = meta[template];
  const icon = overrides?.icon ?? base.icon;
  return {
    id: id('page'),
    title: overrides?.title ?? base.title,
    icon,
    defaultIcon: overrides?.defaultIcon ?? base.icon,
    preset: template,
    template,
    horizonTag: overrides?.horizonTag,
    pinned: overrides?.pinned ?? false,
    archived: false,
    sortOrder: overrides?.sortOrder ?? 0,
    sections: overrides?.sections ?? sectionsForTemplate(template),
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

/** Normalize legacy pages that only have flat `blocks`. */
export function normalizeCustomPage(page: CustomPage): CustomPage {
  const defaultIcon = page.defaultIcon || page.icon || '📄';
  const preset = page.preset || page.template || 'blank';
  if (page.sections?.length) {
    return { ...page, defaultIcon, preset, template: page.template || preset };
  }
  const blocks = page.blocks?.length ? page.blocks : blocksForTemplate(preset);
  return {
    ...page,
    defaultIcon,
    preset,
    template: page.template || preset,
    sections: [{ id: id('sec'), title: 'Main', blocks }],
  };
}
