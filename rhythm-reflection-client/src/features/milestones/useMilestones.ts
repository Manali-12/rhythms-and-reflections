import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { type Milestone, type MilestoneStatus } from './MilestoneRow';

type Options = {
  /** TanStack query key for the list, e.g. `['milestones', 'month', month]`. */
  queryKey: readonly unknown[];
  /** List URL, e.g. `/milestones?horizon=MONTH&periodDate=2026-12-01`. */
  listUrl: string;
  /** Extra body for POST, e.g. `{ horizon: 'MONTH', periodDate: '2026-12-01' }`. */
  createBody: Record<string, unknown>;
};

/**
 * Milestone list state + mutations shared by the Month and Year pages:
 * optimistic add/rename/colour/status/delete, and ▲▼ reorder persisted
 * with a 450ms debounce. Local state resets whenever `queryKey` changes
 * (i.e. the user switches month/year).
 */
export function useMilestones({ queryKey, listUrl, createBody }: Options) {
  const qc = useQueryClient();
  const resetKey = JSON.stringify(queryKey);

  const { data: milestonesData } = useQuery<Milestone[]>({ queryKey, queryFn: () => api.get(listUrl) });
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [newMilestone, setNewMilestone] = useState('');
  const [newColor, setNewColor] = useState<string>('sage');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const pendingOrderRef = useRef(false);
  const reorderTimer = useRef<number | null>(null);

  useEffect(() => {
    setMilestones([]);
    setNewMilestone('');
    setNewColor('sage');
    setEmojiOpen(false);
    pendingOrderRef.current = false;
  }, [resetKey]);

  useEffect(() => {
    if (!pendingOrderRef.current && milestonesData) setMilestones(milestonesData);
  }, [milestonesData]);

  useEffect(
    () => () => {
      if (reorderTimer.current) window.clearTimeout(reorderTimer.current);
    },
    [],
  );

  const createMilestone = useMutation({
    mutationFn: (payload: { title: string; color: string }) => api.post('/milestones', { ...createBody, ...payload }),
    onSuccess: () => {
      setNewMilestone('');
      setEmojiOpen(false);
      qc.invalidateQueries({ queryKey });
      qc.invalidateQueries({ queryKey: ['milestones-all'] });
    },
    onError: () => toast.error('Could not add milestone'),
  });

  const patchMilestone = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => api.patch(`/milestones/${id}`, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      qc.invalidateQueries({ queryKey: ['milestones-all'] });
    },
    onError: () => {
      toast.error('Could not update milestone');
      qc.invalidateQueries({ queryKey });
    },
  });

  const deleteMilestone = useMutation({
    mutationFn: (id: string) => api.del(`/milestones/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      qc.invalidateQueries({ queryKey: ['milestones-all'] });
    },
    onError: () => {
      toast.error('Could not delete milestone');
      qc.invalidateQueries({ queryKey });
    },
  });

  const reorderMilestones = useMutation({
    mutationFn: (ids: string[]) => api.patch('/milestones/reorder', { ids }),
    onSuccess: () => {
      pendingOrderRef.current = false;
      qc.invalidateQueries({ queryKey });
      qc.invalidateQueries({ queryKey: ['milestones-all'] });
    },
    onError: () => {
      pendingOrderRef.current = false;
      toast.error('Could not save milestone order');
      qc.invalidateQueries({ queryKey });
    },
  });

  const handleReorder = (next: Milestone[]) => {
    setMilestones(next);
    pendingOrderRef.current = true;
    if (reorderTimer.current) window.clearTimeout(reorderTimer.current);
    reorderTimer.current = window.setTimeout(async () => {
      try {
        await reorderMilestones.mutateAsync(next.map((ms) => ms.id));
      } catch {
        /* handled by onError */
      }
    }, 450);
  };

  const setMilestoneStatus = (ms: Milestone, status: MilestoneStatus) => {
    setMilestones((prev) => prev.map((x) => (x.id === ms.id ? { ...x, status } : x)));
    patchMilestone.mutate({ id: ms.id, patch: { status } });
  };
  const toggleMilestone = (ms: Milestone) => setMilestoneStatus(ms, ms.status === 'DONE' ? 'PLANNED' : 'DONE');
  const progressMilestone = (ms: Milestone) =>
    setMilestoneStatus(ms, ms.status === 'IN_PROGRESS' ? 'PLANNED' : 'IN_PROGRESS');

  const renameMilestone = (ms: Milestone, title: string) => {
    setMilestones((prev) => prev.map((x) => (x.id === ms.id ? { ...x, title } : x)));
    patchMilestone.mutate({ id: ms.id, patch: { title } });
  };
  const recolorMilestone = (ms: Milestone, color: string) => {
    setMilestones((prev) => prev.map((x) => (x.id === ms.id ? { ...x, color } : x)));
    patchMilestone.mutate({ id: ms.id, patch: { color } });
  };
  const removeMilestone = (ms: Milestone) => {
    setMilestones((prev) => prev.filter((x) => x.id !== ms.id));
    deleteMilestone.mutate(ms.id);
  };
  const addMilestone = () => {
    const title = newMilestone.trim();
    if (!title) return;
    createMilestone.mutate({ title, color: newColor });
  };
  const moveMilestone = (id: string, direction: -1 | 1) => {
    const index = milestones.findIndex((ms) => ms.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= milestones.length) return;
    const next = [...milestones];
    [next[index], next[target]] = [next[target], next[index]];
    handleReorder(next);
  };
  const pickEmoji = (emoji: string) => {
    setNewMilestone((prev) => (prev.trim().startsWith(emoji) ? prev : `${emoji} ${prev}`.trim()));
  };
  const milestonesDone = milestones.filter((ms) => ms.status === 'DONE').length;

  return {
    milestones,
    newMilestone,
    setNewMilestone,
    newColor,
    setNewColor,
    emojiOpen,
    setEmojiOpen,
    createMilestone,
    addMilestone,
    toggleMilestone,
    progressMilestone,
    renameMilestone,
    recolorMilestone,
    removeMilestone,
    moveMilestone,
    pickEmoji,
    milestonesDone,
  };
}
