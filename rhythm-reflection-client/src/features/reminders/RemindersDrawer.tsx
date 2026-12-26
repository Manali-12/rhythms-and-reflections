import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  DEFAULT_REMINDERS,
  useSaveSetting,
  useSettings,
  type CustomReminder,
  type ReminderRepeat,
  type RemindersConfig,
} from '../../api/settings';
import { Icon } from '../../components/Icon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Button, Input, Select } from '../../components/ui';
import {
  newCustomReminder,
  normalizeReminders,
  requestNotifyPermission,
} from './reminders';

export function RemindersDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const cfg = normalizeReminders(settings?.reminders);
  const [draft, setDraft] = useState<RemindersConfig>(cfg);

  useEffect(() => {
    if (open) setDraft(normalizeReminders(settings?.reminders));
  }, [open, settings?.reminders]);

  const persist = (next: RemindersConfig, msg?: string) => {
    setDraft(next);
    save.mutate(
      { key: 'reminders', value: { ...next, version: (cfg.version ?? 1) + 1 } },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save reminders'),
      },
    );
  };

  const askPermission = async () => {
    const perm = await requestNotifyPermission();
    if (perm === 'unsupported') {
      toast.message('Browser notifications unavailable — in-app toasts will be used');
      return;
    }
    persist({ ...draft, notifyPermission: perm === 'default' ? 'default' : perm }, perm === 'granted' ? 'Notifications enabled' : 'Permission saved');
    if (perm === 'denied') toast.message('Notifications blocked — we’ll use in-app toasts instead');
  };

  const patchCustom = (id: string, upd: Partial<CustomReminder>) => {
    persist({
      ...draft,
      custom: draft.custom.map((c) => (c.id === id ? { ...c, ...upd } : c)),
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="modal reminders-modal"
            role="dialog"
            aria-labelledby="reminders-title"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reminders-head">
              <h2 id="reminders-title">
                Notifications &amp; Reminders
                <InfoTooltip content="Planned block alerts, end-of-day to-do digests, and custom reminders. Uses browser notifications when allowed; otherwise in-app toasts. Quiet hours are respected." />
              </h2>
              <button type="button" className="ui-icon-btn" aria-label="Close" onClick={onClose}>
                <Icon name="close" size={16} strokeWidth={2.2} />
              </button>
            </div>

            <section className="reminders-section">
              <h3>Browser notifications</h3>
              <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                Status: <strong>{typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'}</strong>
              </p>
              <Button size="sm" onClick={() => void askPermission()}>
                Request permission
              </Button>
            </section>

            <section className="reminders-section">
              <h3>Planned blocks</h3>
              <label className="field">
                <span>Notify ahead</span>
                <Select
                  label="Block lead time"
                  value={String(draft.blockLeadMinutes)}
                  options={[
                    { value: '0', label: 'Off' },
                    { value: '5', label: '5 minutes' },
                    { value: '10', label: '10 minutes' },
                    { value: '15', label: '15 minutes' },
                  ]}
                  onChange={(e) => persist({ ...draft, blockLeadMinutes: Number(e.target.value) })}
                />
              </label>
            </section>

            <section className="reminders-section">
              <h3>Remaining to-dos</h3>
              <label className="field">
                <span>Daily digest time</span>
                <Input
                  type="time"
                  value={draft.todosDigestTime}
                  onChange={(e) => persist({ ...draft, todosDigestTime: e.target.value })}
                />
              </label>
              <button type="button" className="ui-add-btn" onClick={() => persist({ ...draft, todosDigestTime: '' }, 'To-do digest off')}>
                Turn off digest
              </button>
            </section>

            <section className="reminders-section">
              <h3>Quiet hours</h3>
              <div className="reminders-quiet">
                <Input type="time" value={draft.quietStart} aria-label="Quiet start" onChange={(e) => persist({ ...draft, quietStart: e.target.value })} />
                <span className="muted">→</span>
                <Input type="time" value={draft.quietEnd} aria-label="Quiet end" onChange={(e) => persist({ ...draft, quietEnd: e.target.value })} />
              </div>
            </section>

            <section className="reminders-section">
              <div className="reminders-custom-head">
                <h3>Custom reminders</h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => persist({ ...draft, custom: [...draft.custom, newCustomReminder()] }, 'Reminder added')}
                >
                  + Add
                </Button>
              </div>
              {draft.custom.length === 0 ? (
                <div className="empty-note">No custom reminders yet.</div>
              ) : (
                <div className="reminders-custom-list">
                  {draft.custom.map((c) => (
                    <div key={c.id} className={`reminders-custom-row ${c.enabled ? '' : 'off'}`}>
                      <input
                        type="checkbox"
                        checked={c.enabled}
                        aria-label="Enabled"
                        onChange={(e) => patchCustom(c.id, { enabled: e.target.checked })}
                      />
                      <Input value={c.label} aria-label="Label" onChange={(e) => patchCustom(c.id, { label: e.target.value })} />
                      <Input type="time" value={c.time} aria-label="Time" onChange={(e) => patchCustom(c.id, { time: e.target.value })} />
                      <Select
                        label="Repeat"
                        value={c.repeat}
                        options={[
                          { value: 'once', label: 'Once' },
                          { value: 'daily', label: 'Daily' },
                          { value: 'weekdays', label: 'Weekdays' },
                          { value: 'weekly', label: 'Weekly' },
                        ]}
                        onChange={(e) => patchCustom(c.id, { repeat: e.target.value as ReminderRepeat })}
                      />
                      <button
                        type="button"
                        className="ui-icon-btn danger"
                        aria-label="Remove"
                        onClick={() =>
                          persist({ ...draft, custom: draft.custom.filter((x) => x.id !== c.id) }, 'Reminder removed')
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="modal-actions">
              <Button variant="ghost" onClick={() => persist({ ...DEFAULT_REMINDERS, custom: [] }, 'Reminders reset')}>
                Reset defaults
              </Button>
              <div style={{ flex: 1 }} />
              <Button variant="primary" onClick={onClose}>
                Done
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
