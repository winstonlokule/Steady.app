import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApp } from '../ctx';
import { addDays, fmt, today, WEEKDAYS, weekday } from '../dates';
import { CYCLE_LEN, entryOf, inBreak, Item, itemsFor, live, logId, LOOP_NAMES, phaseOf, position, score, targetOn } from '../rules';
import { newActivity } from '../seed';
import { Log, Status, UNITS, Unit } from '../types';
import { Button, Card, Chip, InlineValue, Input, Row, Select, T } from '../ui';

const STATUSES: [Status, string][] = [['done', 'Done'], ['part', 'Partial'], ['skip', 'Skipped']];

/** A plain text box. Nothing is saved until you tap Save notes. */
function Notes({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const changed = text.trim() !== value;
  return (
    <View style={{ gap: 8 }}>
      <Input accessibilityLabel="Notes" placeholder="How it felt, what to change next time" multiline value={text} onChangeText={setText} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <Row>
        <Button kind={changed ? 'solid' : 'ghost'} title="Save notes" onPress={() => onSave(text.trim())} />
        {!changed && !!value && <T size={13} muted accessibilityLiveRegion="polite">Saved ✓</T>}
        {changed && <T size={13} muted>Not saved yet</T>}
      </Row>
    </View>
  );
}

export function TodayScreen({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { data, theme, save, latest } = useApp();
  const [quick, setQuick] = useState('');
  const t = today();
  const editable = date <= t;
  const items = itemsFor(data, date);
  const s = score(data, date);
  const day = data.days.find((d) => d.id === date);
  const plans = live(data.plans).sort((a, b) => a.position - b.position);
  const general = plans.find((p) => p.kind === 'general');

  const current = (it: Item) => latest().logs.find((l) => l.id === logId(date, it.activity.id) && !l.deleted);
  const writeLog = (it: Item, change: (now: Log) => Partial<Log>) => {
    const base: Log = current(it) ?? { id: logId(date, it.activity.id), date, activityId: it.activity.id, planId: it.plan.id, name: it.activity.name, status: '', actual: '', kg: null, minutes: null, sets: null, amount: null, unit: '', updatedAt: 0, deleted: 0 };
    save([{ table: 'logs', row: { ...base, ...change(base), updatedAt: Date.now(), deleted: 0 } }]);
  };
  /** Change sets / amount / unit / kg. Older entries are converted to this form the first time you edit them. */
  const writeEntry = (it: Item, patch: { sets?: number | null; amount?: number | null; unit?: Unit; kg?: number | null }) =>
    writeLog(it, (now) => {
      const e = { ...entryOf(now, it.activity), ...patch };
      const filled = patch.unit === undefined; // choosing a unit alone does not count as doing it
      return { sets: e.sets, amount: e.amount, unit: e.unit, kg: e.kg, minutes: null, status: now.status || (filled && (patch.sets != null || patch.amount != null || patch.kg != null) ? 'done' : '') };
    });
  const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return n >= 0 ? n : null; };
  const writeDay = (patch: { energy?: number; notes?: string }) => {
    const now = latest().days.find((d) => d.id === date);
    save([{ table: 'days', row: { id: date, date, energy: now?.energy ?? 0, notes: now?.notes ?? '', ...patch, updatedAt: Date.now(), deleted: 0 } }]);
  };

  const addTask = () => {
    if (!quick.trim() || !general) return;
    save([{ table: 'activities', row: newActivity(general.id, data.activities.length, { name: quick.trim(), section: 'One-off', repeat: 'once', date }) }]);
    setQuick('');
  };

  return (
    <View style={{ gap: 14 }}>
      <Row style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}>
        <Button kind="ghost" small title="‹" label="Previous day" onPress={() => setDate(addDays(date, -1))} />
        <T bold size={17}>{date === t ? `Today, ${fmt(date)}` : fmt(date)}</T>
        <Row style={{ flexWrap: 'nowrap' }}>
          {date !== t && <Button small kind="ghost" title="Today" onPress={() => setDate(t)} />}
          <Button kind="ghost" small title="›" label="Next day" onPress={() => setDate(addDays(date, 1))} />
        </Row>
      </Row>
      <Row style={{ flexWrap: 'nowrap', gap: 4 }}>
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => {
          const d = addDays(date, i);
          const pct = d <= t ? score(data, d).pct : null;
          return (
            <Pressable key={d} accessibilityLabel={`Show ${fmt(d)}`} onPress={() => setDate(d)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: i === 0 ? theme.accent : theme.line, backgroundColor: i === 0 ? theme.soft : theme.surface }}>
              <T size={11} muted>{WEEKDAYS[weekday(d) - 1]}</T>
              <T bold size={17} color={d === t ? theme.accent : undefined}>{Number(d.slice(8))}</T>
              <T size={10} muted>{pct ? `${pct}%` : '–'}</T>
            </Pressable>
          );
        })}
      </Row>

      <View style={{ backgroundColor: theme.accent, borderRadius: 12, padding: 16, gap: 8 }}>
        <T size={28} bold color={theme.onAccent}>{s.total ? `${s.done} of ${s.total} done` : 'Nothing planned'}</T>
        {plans.filter((p) => p.kind === 'steady').map((p) => {
          const pos = position(p, date);
          return (
            <T key={p.id} size={14} color={theme.onAccent}>
              {p.name}: {inBreak(p, date) ? 'rest week, day count paused' : pos ? `Day ${pos.day} of ${CYCLE_LEN} · ${p.id === 'plan-steady' ? LOOP_NAMES[(pos.day - 1) % 7] + ' · ' : ''}cycle ${pos.cycle} · ${phaseOf(pos.day)} block` : 'starts later'}
            </T>
          );
        })}
        <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(128,128,128,0.35)', overflow: 'hidden' }}>
          <View style={{ height: 8, width: `${s.pct ?? 0}%`, backgroundColor: theme.onAccent }} />
        </View>
      </View>

      {!editable && <T muted size={13}>Plan preview. Logging opens on the day itself.</T>}

      {plans.map((p) => {
        const mine = items.filter((it) => it.plan.id === p.id);
        if (!mine.length) return null;
        const sections = [...new Set(mine.map((it) => it.activity.section))];
        return (
          <Card key={p.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T bold size={19}>{p.name}</T>
              {editable && mine.some((it) => !it.log) && (
                <Button small kind="ghost" title="Mark all done" label={`Mark all done in ${p.name}`} onPress={() => save(mine.filter((it) => !it.log).map((it) => ({
                  table: 'logs' as const, row: { id: logId(date, it.activity.id), date, activityId: it.activity.id, planId: p.id, name: it.activity.name, status: 'done' as const, actual: '', kg: null, minutes: null, sets: null, amount: null, unit: '' as const, updatedAt: Date.now(), deleted: 0 },
                })))} />
              )}
            </Row>
            {sections.map((sec) => (
              <View key={sec} style={{ gap: 2 }}>
                <T muted bold size={12}>{sec.toUpperCase()}</T>
                {mine.filter((it) => it.activity.section === sec).map((it) => {
                  const st = it.log?.status ?? '';
                  const ent = entryOf(it.log, it.activity);
                  return (
                    <View key={it.activity.id} style={{ borderBottomWidth: 1, borderColor: theme.line, paddingVertical: 8, gap: 6 }}>
                      <View>
                        <T color={st === 'done' ? theme.good : st === 'skip' ? theme.muted : undefined} style={st === 'skip' ? { textDecorationLine: 'line-through' } : undefined}>{it.activity.name}</T>
                        {!!targetOn(p, it.activity, date) && <T muted size={13}>Target {targetOn(p, it.activity, date)}</T>}
                      </View>
                      {editable && (
                        <>
                        <Row>
                          {STATUSES.map(([v, label]) => <Chip key={v} title={label} label={`${it.activity.name}: ${label}`} on={st === v} onPress={() => writeLog(it, (now) => ({ status: now.status === v ? '' : v }))} />)}
                        </Row>
                        <Row>
                          <InlineValue key={`s-${date}`} label={`${it.activity.name} sets`} placeholder="Sets" unit=" sets" width={64} grow={false} keyboardType="number-pad" value={ent.sets != null ? String(ent.sets) : ''}
                            onCommit={(v) => writeEntry(it, { sets: num(v) })} />
                          <T muted>×</T>
                          <InlineValue key={`a-${date}`} label={`${it.activity.name} amount`} placeholder={ent.unit === 'reps' ? 'Reps' : ent.unit === 'secs' ? 'Seconds' : 'Minutes'} unit={` ${ent.unit}`} width={86} grow={false} keyboardType="decimal-pad" value={ent.amount != null ? String(ent.amount) : ''}
                            onCommit={(v) => writeEntry(it, { amount: num(v) })} />
                          <Select label={`${it.activity.name} unit`} value={ent.unit} options={UNITS} onChange={(unit) => writeEntry(it, { unit })} />
                          {!!it.activity.weighted && (
                            <InlineValue key={`k-${date}`} label={`${it.activity.name} kg`} placeholder="kg" unit=" kg" width={72} grow={false} keyboardType="decimal-pad" value={ent.kg != null ? String(ent.kg) : ''}
                              onCommit={(v) => writeEntry(it, { kg: num(v) })} />
                          )}
                        </Row>
                        </>
                      )}
                    </View>
                  );
                })}
              </View>
            ))}
          </Card>
        );
      })}

      {!!general && (
        <Card>
          <T bold>Add a one-off task for {date === t ? 'today' : fmt(date)}</T>
          <Row style={{ flexWrap: 'nowrap' }}>
            <Input placeholder="e.g. Pay water bill" value={quick} onChangeText={setQuick} onSubmitEditing={addTask} style={{ flex: 1 }} />
            <Button title="Add" onPress={addTask} />
          </Row>
        </Card>
      )}

      {editable && (
        <Card>
          <T bold>How was the day?</T>
          <Row>
            <T muted size={13}>Energy</T>
            {[1, 2, 3, 4, 5].map((n) => <Chip key={n} title={String(n)} label={`Energy ${n}`} on={day?.energy === n} onPress={() => writeDay({ energy: day?.energy === n ? 0 : n })} />)}
          </Row>
          <Notes key={date} value={day?.notes ?? ''} onSave={(v) => writeDay({ notes: v })} />
        </Card>
      )}
    </View>
  );
}
