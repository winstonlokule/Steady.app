import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../ctx';
import { addDays, fmt, today, WEEKDAYS, weekday } from '../dates';
import { CYCLE_LEN, dateOfCycleDay, daysList, live, position, startsOf } from '../rules';
import { newActivity } from '../seed';
import { Activity, Plan, UNITS } from '../types';
import { Button, Card, Chip, DangerButton, DateField, DraftInput, Input, Row, Select, T } from '../ui';

const summary = (p: Plan, a: Activity) => {
  if (a.repeat === 'once') return a.date ? `Once, ${fmt(a.date)}` : 'Once';
  const d = daysList(a);
  if (!d.length) return 'Not scheduled';
  const when = d.length === 7 ? 'Every day' : p.kind === 'steady' ? `Days ${d.join(', ')} of each week` : d.map((x) => WEEKDAYS[x - 1]).join(', ');
  return a.fromDay > 1 && p.kind === 'steady' ? `${when}, from day ${a.fromDay}` : when;
};

function ActivityForm({ plan, activity, isNew, onClose }: { plan: Plan; activity: Activity; isNew: boolean; onClose: () => void }) {
  const { data, save, theme } = useApp();
  const [a, setA] = useState(activity);
  const [error, setError] = useState('');
  const set = (patch: Partial<Activity>) => setA((old) => ({ ...old, ...patch }));
  const steady = plan.kind === 'steady';
  const toggle = (n: number) => {
    const d = daysList(a);
    set({ days: (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]).sort().join(',') });
  };
  const submit = () => {
    if (!a.name.trim()) return setError('Give the activity a name.');
    if (a.repeat === 'days' && !a.days) return setError('Pick at least one day.');
    if (a.repeat === 'once' && !a.date) return setError('Pick the date.');
    const fromDay = Math.min(CYCLE_LEN, Math.max(1, Math.round(a.fromDay) || 1));
    save([{ table: 'activities', row: { ...a, name: a.name.trim(), section: a.section.trim() || 'Tasks', fromDay, updatedAt: Date.now() } }]);
    onClose();
  };
  return (
    <View style={{ borderWidth: 1, borderColor: theme.accent, borderRadius: 10, padding: 12, gap: 10 }}>
      <T bold>{isNew ? 'New activity' : 'Edit activity'}</T>
      <Input placeholder="Name" value={a.name} onChangeText={(name) => set({ name })} />
      <Input placeholder="Group, e.g. Workout or Chores" value={a.section} onChangeText={(section) => set({ section })} />
      <Input placeholder="Target, e.g. 3 × 10 or 20 min" value={a.target} onChangeText={(target) => set({ target })} />
      <Row>
        <Chip title="Routine" on={a.repeat === 'days'} onPress={() => set({ repeat: 'days' })} />
        <Chip title="One-off" on={a.repeat === 'once'} onPress={() => set({ repeat: 'once', date: a.date || today() })} />
      </Row>
      {a.repeat === 'once' ? <DateField label="Date" value={a.date} onChange={(date) => set({ date })} /> : (
        <>
          <T muted size={13}>{steady ? 'Which days of the 7-day loop? Day 1 is the cycle start.' : 'Which weekdays?'}</T>
          <Row>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => {
              const name = steady ? `${n}` : WEEKDAYS[n - 1];
              return <Chip key={n} title={name} label={steady ? `Day ${n}` : name} on={daysList(a).includes(n)} onPress={() => toggle(n)} />;
            })}
          </Row>
          {steady && (
            <>
              <Row><T muted size={13}>Starts on day (1–49)</T><Input accessibilityLabel="Starts on day" keyboardType="number-pad" style={{ width: 70 }} value={a.fromDay ? String(a.fromDay) : ''} onChangeText={(v) => set({ fromDay: Number(v.replace(/\D/g, '')) })} /></Row>
              <T muted size={13}>Target changes later in the cycle (optional), one per line as day: target</T>
              <Input accessibilityLabel="Target changes" placeholder="20: 3 × 30 s" multiline value={a.changes} onChangeText={(changes) => set({ changes })} style={{ minHeight: 56, textAlignVertical: 'top' }} />
            </>
          )}
        </>
      )}
      <Row><T muted size={13}>Counted in</T><Select label="Counted in" value={a.unit} options={UNITS} onChange={(unit) => set({ unit })} /></Row>
      <Row><Chip title="Log weight (kg)" on={!!a.weighted} onPress={() => set({ weighted: a.weighted ? 0 : 1 })} /></Row>
      {!isNew && live(data.plans).length > 1 && (
        <Row><T muted size={13}>Plan</T>{live(data.plans).map((p) => <Chip key={p.id} title={p.name} label={`Move to ${p.name}`} on={a.planId === p.id} onPress={() => set({ planId: p.id })} />)}</Row>
      )}
      {!!error && <T color={theme.warn} size={13}>{error}</T>}
      <Row>
        <Button title="Save activity" onPress={submit} />
        <Button kind="ghost" title="Cancel" onPress={onClose} />
        {!isNew && <DangerButton title="Delete" confirm="Delete? Past logs stay" onPress={() => { save([{ table: 'activities', row: { ...activity, deleted: 1, updatedAt: Date.now() } }]); onClose(); }} />}
      </Row>
    </View>
  );
}

function CycleCard({ plan }: { plan: Plan }) {
  const { save } = useApp();
  const [next, setNext] = useState('');
  const t = today();
  const starts = startsOf(plan);
  const pos = position(plan, t);
  const current = pos?.anchor ?? starts[0] ?? '';
  const update = (patch: Partial<Plan>) => save([{ table: 'plans', row: { ...plan, ...patch, updatedAt: Date.now() } }]);
  const setStarts = (list: string[]) => update({ starts: [...new Set(list)].sort().join(',') });
  const end = pos ? dateOfCycleDay(plan, t, CYCLE_LEN) : null;
  return (
    <Card>
      <T bold size={17}>49-day cycle</T>
      <T muted size={13}>
        {pos ? `Cycle ${pos.cycle}, day ${pos.day}. This cycle ends ${fmt(end!)}, then the next 49 days begin on their own.` : current > t ? `Day 1 is ${fmt(current)}.` : current ? 'Paused for the rest week.' : 'Choose a start date.'}
      </T>
      <DateField label="Start date" value={current} onChange={(d) => setStarts([...starts.filter((s) => s !== current), d])} />
      {!!current && <T muted size={13}>Day 1 falls on a {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][weekday(current) - 1]}. Changing it renumbers the days. Your logs stay on their dates.</T>}
      <DateField label="Or restart with a new cycle on" value={next} onChange={setNext} />
      {!!next && <Row><Button small title={`Start new cycle ${fmt(next)}`} onPress={() => { setStarts([...starts, next]); setNext(''); }} /></Row>}
      {starts.length > 1 && (
        <Row><T muted size={13}>Start dates:</T>{starts.map((s) => <DangerButton key={s} title={`${fmt(s)} ×`} confirm="Remove?" onPress={() => setStarts(starts.filter((x) => x !== s))} />)}</Row>
      )}
      <T bold size={14}>Rest week (day count pauses)</T>
      <DateField label="From" value={plan.breakFrom} onChange={(d) => update({ breakFrom: d, breakTo: plan.breakTo >= d ? plan.breakTo : addDays(d, 6) })} />
      <DateField label="To" value={plan.breakTo} onChange={(d) => update({ breakTo: d })} />
      {!!plan.breakFrom && <Row><Button small kind="ghost" title="Remove rest week" onPress={() => update({ breakFrom: '', breakTo: '' })} /></Row>}
    </Card>
  );
}

export function PlansScreen() {
  const { data, save, theme } = useApp();
  const plans = live(data.plans).sort((a, b) => a.position - b.position);
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const [editing, setEditing] = useState<{ activity: Activity; isNew: boolean } | null>(null);
  const [newName, setNewName] = useState('');
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  const acts = plan ? live(data.activities).filter((a) => a.planId === plan.id).sort((a, b) => a.position - b.position) : [];
  const sections = [...new Set(acts.map((a) => a.section))];
  const update = (patch: Partial<Plan>) => save([{ table: 'plans', row: { ...plan!, ...patch, updatedAt: Date.now() } }]);
  const open = (activity: Activity, isNew: boolean) => setEditing({ activity, isNew });
  const form = editing && plan && <ActivityForm key={editing.activity.id} plan={plan} {...editing} onClose={() => setEditing(null)} />;

  const addPlan = (kind: Plan['kind']) => {
    if (!newName.trim()) return;
    const id = `p-${Date.now().toString(36)}`;
    save([{ table: 'plans', row: { id, name: newName.trim(), kind, starts: kind === 'steady' ? today() : '', breakFrom: '', breakTo: '', position: data.plans.length, updatedAt: Date.now(), deleted: 0 } }]);
    setPlanId(id); setNewName(''); setEditing(null);
  };

  return (
    <View style={{ gap: 14 }}>
      <Row>{plans.map((p) => <Chip key={p.id} title={p.name} label={`Open plan ${p.name}`} on={p.id === plan?.id} onPress={() => { setPlanId(p.id); setEditing(null); }} />)}</Row>
      {plan && (
        <>
          <Card>
            <DraftInput key={plan.id} accessibilityLabel="Plan name" value={plan.name} onCommit={(v) => v.trim() && update({ name: v.trim() })} />
            <T muted size={13}>Plan type</T>
            <Row>
              <Chip title="STEADY (49 days, repeats)" on={plan.kind === 'steady'} onPress={() => plan.kind !== 'steady' && update({ kind: 'steady', starts: plan.starts || today() })} />
              <Chip title="General tracker" on={plan.kind === 'general'} onPress={() => update({ kind: 'general' })} />
            </Row>
            <T muted size={13}>{plan.kind === 'steady' ? 'Activity days count from the cycle start (Day 1 to 7).' : 'Activities repeat on weekdays, or happen once.'} Switching type keeps the day numbers, so check each activity's days.</T>
            {plans.length > 1 && <Row><DangerButton title="Delete plan" confirm="Delete plan and its activities?" onPress={() => { update({ deleted: 1 }); setPlanId(''); }} /></Row>}
          </Card>
          {plan.kind === 'steady' && <CycleCard key={plan.id} plan={plan} />}
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T bold size={17}>Activities ({acts.length})</T>
              <Button small title="+ Add activity" onPress={() => open(newActivity(plan.id, data.activities.length, { since: today() }), true)} />
            </Row>
            {editing?.isNew && form}
            {!acts.length && <T muted>No activities yet. Add your first one.</T>}
            {sections.map((sec) => (
              <View key={sec}>
                <T muted bold size={12}>{sec.toUpperCase()}</T>
                {acts.filter((a) => a.section === sec).map((a) => editing && !editing.isNew && editing.activity.id === a.id ? <View key={a.id}>{form}</View> : (
                  <Row key={a.id} style={{ flexWrap: 'nowrap', borderBottomWidth: 1, borderColor: theme.line, paddingVertical: 8 }}>
                    <View style={{ flex: 1 }}>
                      <T>{a.name}</T>
                      <T muted size={13}>{[a.target, summary(plan, a)].filter(Boolean).join(' · ')}</T>
                    </View>
                    <Button small kind="ghost" title="Edit" label={`Edit ${a.name}`} onPress={() => open(a, false)} />
                  </Row>
                ))}
              </View>
            ))}
          </Card>
        </>
      )}
      <Card>
        <T bold>New plan</T>
        <Input placeholder="Plan name, e.g. House chores" value={newName} onChangeText={setNewName} />
        <Row>
          <Button small title="Create as general tracker" onPress={() => addPlan('general')} />
          <Button small kind="ghost" title="Create as STEADY plan" onPress={() => addPlan('steady')} />
        </Row>
      </Card>
    </View>
  );
}
