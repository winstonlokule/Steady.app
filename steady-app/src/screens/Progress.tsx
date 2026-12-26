import React, { useState } from 'react';
import { View } from 'react-native';
import { Chart, Point } from '../charts';
import { useApp } from '../ctx';
import { addDays, diffDays, fmt, today } from '../dates';
import { CYCLE_LEN, dateOfCycleDay, entryOf, live, minutesOf, phaseOf, position, score, streak } from '../rules';
import { Card, Chip, DangerButton, DateField, Input, Row, T, Button } from '../ui';

const RANGES: [number, string][] = [[14, '14 days'], [49, '49 days'], [0, 'All']];

export function ProgressScreen() {
  const { data, save, theme } = useApp();
  const t = today();
  const [planId, setPlanId] = useState('');
  const [range, setRange] = useState(14);
  const [kg, setKg] = useState('');
  const [date, setDate] = useState(t);
  const [msg, setMsg] = useState('');
  const [actId, setActId] = useState('');
  const [table, setTable] = useState(false);

  const plans = live(data.plans).sort((a, b) => a.position - b.position);
  const pid = plans.some((p) => p.id === planId) ? planId : '';
  const logs = live(data.logs).filter((l) => l.status && (!pid || l.planId === pid) && l.date <= t);
  const firstLog = logs.map((l) => l.date).sort()[0];
  const from = range ? addDays(t, 1 - range) : (firstLog ?? t);
  const span = Array.from({ length: diffDays(from, t) + 1 }, (_, i) => addDays(from, i));
  // Days before the first log are blank, not zero.
  const daily: Point[] = span.map((d) => ({ date: d, value: firstLog && d >= firstLog ? score(data, d, pid || undefined).pct : null }));
  const minutesDaily: Point[] = span.map((d) => ({ date: d, value: Math.round(10 * logs.filter((l) => l.date === d).reduce((n, l) => n + (minutesOf(entryOf(l, data.activities.find((a) => a.id === l.activityId))) ?? 0), 0)) / 10 }));
  const anyMinutes = minutesDaily.some((p) => (p.value ?? 0) > 0);
  const counted = daily.filter((p) => p.value != null).map((p) => p.value as number);
  const average = counted.length ? Math.round(counted.reduce((a, b) => a + b, 0) / counted.length) : 0;

  const weights = live(data.weights).sort((a, b) => a.date.localeCompare(b.date));
  const gain = weights.length > 1 ? Math.round((weights[weights.length - 1].kg - weights[0].kg) * 10) / 10 : null;

  const saveWeight = () => {
    const v = parseFloat(kg.replace(',', '.'));
    if (!(v >= 20 && v <= 300)) return setMsg('Enter a weight between 20 and 300 kg.');
    if (date > t) return setMsg('That date is in the future.');
    save([{ table: 'weights', row: { id: date, date, kg: v, updatedAt: Date.now(), deleted: 0 } }]);
    setKg(''); setMsg(`Saved ${v} kg for ${fmt(date)}.`);
  };

  // Per-activity numbers: kg when logged, otherwise the best number typed in "actual".
  const byAct = new Map<string, { name: string; unit: string; kg: Point[]; amounts: Point[] }>();
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    if (l.status === 'skip') continue;
    const act = data.activities.find((x) => x.id === l.activityId);
    const e = entryOf(l, act);
    const row = byAct.get(l.activityId) ?? { name: act?.name ?? l.name, unit: e.unit, kg: [], amounts: [] };
    row.unit = e.unit;
    if (e.kg != null) row.kg.push({ date: l.date, value: e.kg });
    if (e.amount != null) row.amounts.push({ date: l.date, value: e.amount });
    if (row.kg.length || row.amounts.length) byAct.set(l.activityId, row);
  }
  const ids = [...byAct.keys()];
  const chosen = byAct.get(actId) ?? byAct.get(ids[0]);

  const steady = plans.find((p) => p.kind === 'steady' && (!pid || p.id === pid));
  const pos = steady ? position(steady, t) : null;

  const counts = new Map<string, { name: string; done: number; part: number; skip: number }>();
  for (const l of logs.filter((x) => x.date >= from)) {
    const c = counts.get(l.activityId) ?? { name: l.name, done: 0, part: 0, skip: 0 };
    c[l.status as 'done']++;
    counts.set(l.activityId, c);
  }

  const stat = (value: string, label: string) => (
    <View style={{ flexGrow: 1, flexBasis: 130, backgroundColor: theme.surface, borderColor: theme.line, borderWidth: 1, borderRadius: 12, padding: 12 }}>
      <T bold size={24}>{value}</T><T muted size={12}>{label}</T>
    </View>
  );

  return (
    <View style={{ gap: 14 }}>
      <Row>
        <Chip title="All plans" on={!pid} onPress={() => setPlanId('')} />
        {plans.map((p) => <Chip key={p.id} title={p.name} label={`Filter ${p.name}`} on={pid === p.id} onPress={() => setPlanId(p.id)} />)}
      </Row>
      <Row>{RANGES.map(([n, label]) => <Chip key={n} title={label} on={range === n} onPress={() => setRange(n)} />)}</Row>
      <Row style={{ alignItems: 'stretch' }}>
        {stat(`${average}%`, 'average completion')}
        {stat(String(streak(data, t, pid || undefined)), 'day streak')}
        {stat(String(logs.filter((l) => l.date >= from && l.status === 'done').length), 'activities done')}
        {stat(gain == null ? (weights[0] ? `${weights[0].kg} kg` : '–') : `${gain > 0 ? '+' : ''}${gain} kg`, gain == null ? 'current weight' : 'since first weigh-in')}
      </Row>

      <Card>
        <T bold size={17}>Daily completion</T>
        <Chart type="bar" unit="%" name="Daily completion" points={daily} />
        <T muted size={12}>Partial counts as half.</T>
      </Card>

      {anyMinutes && (
        <Card>
          <T bold size={17}>Time spent</T>
          <Chart type="bar" unit=" min" name="Minutes per day" points={minutesDaily} />
          <T muted size={12}>Time-based entries added up (sets × amount), per day.</T>
        </Card>
      )}

      <Card>
        <T bold size={17}>Weight check-in</T>
        <DateField label="Date" value={date} onChange={setDate} />
        <Row style={{ flexWrap: 'nowrap' }}>
          <Input placeholder="Weight in kg" keyboardType="decimal-pad" value={kg} onChangeText={setKg} onSubmitEditing={saveWeight} style={{ flex: 1 }} />
          <Button title="Save weight" onPress={saveWeight} />
        </Row>
        {!!msg && <T muted size={13}>{msg}</T>}
        <Chart type="line" unit=" kg" name="Body weight" points={weights.map((w) => ({ date: w.date, value: w.kg }))} />
        {[...weights].reverse().slice(0, 6).map((w) => (
          <Row key={w.id} style={{ justifyContent: 'space-between' }}>
            <T size={13}>{fmt(w.date)}</T><T size={13} bold>{w.kg} kg</T>
            <DangerButton title="Delete" confirm="Sure?" onPress={() => save([{ table: 'weights', row: { ...w, deleted: 1, updatedAt: Date.now() } }])} />
          </Row>
        ))}
      </Card>

      <Card>
        <T bold size={17}>Strength, reps and time</T>
        {chosen ? (
          <>
            <Row>{ids.map((id) => <Chip key={id} title={byAct.get(id)!.name} label={`Chart ${byAct.get(id)!.name}`} on={byAct.get(id) === chosen} onPress={() => setActId(id)} />)}</Row>
            {!!chosen.amounts.length && <><T muted size={13}>Amount per set ({chosen.unit})</T><Chart type="line" unit={` ${chosen.unit}`} name={`${chosen.name} ${chosen.unit}`} points={chosen.amounts} /></>}
            {!!chosen.kg.length && <><T muted size={13}>Weight used (kg)</T><Chart type="line" unit=" kg" name={`${chosen.name} weight`} points={chosen.kg} /></>}
          </>
        ) : <T muted>Log reps, seconds or minutes (and kg) and and each activity gets its own chart here.</T>}
      </Card>

      {steady && pos && (
        <Card>
          <T bold size={17}>{steady.name}: cycle {pos.cycle}</T>
          <T muted size={13}>Darker means more completed. The outline is today.</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', maxWidth: 420 }}>
            {Array.from({ length: CYCLE_LEN }, (_, i) => {
              const d = dateOfCycleDay(steady, t, i + 1)!;
              const pct = d <= t ? score(data, d, steady.id).pct : null;
              return (
                <View key={i} style={{ width: '14.28%', padding: 2 }}>
                  <View accessibilityLabel={`Day ${i + 1}, ${fmt(d)}, ${phaseOf(i + 1)}, ${pct ?? 0}% done`}
                    style={{ borderRadius: 6, borderWidth: d === t ? 2 : 1, borderColor: d === t ? theme.ink : theme.line, overflow: 'hidden', alignItems: 'center', paddingVertical: 6 }}>
                    <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: theme.accent, opacity: pct ? 0.15 + (pct / 100) * 0.45 : 0 }} />
                    <T size={12} muted={!pct}>{i + 1}</T>
                  </View>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T bold size={17}>By activity</T>
          <Button small kind="ghost" title={table ? 'Hide' : 'Show'} label="Show activity table" onPress={() => setTable(!table)} />
        </Row>
        {table && (counts.size ? (
          <View>
            <Row style={{ flexWrap: 'nowrap' }}><T muted size={12} style={{ flex: 1 }}>ACTIVITY</T>{['Done', 'Part', 'Skip'].map((h) => <T key={h} muted size={12} style={{ width: 40, textAlign: 'right' }}>{h}</T>)}</Row>
            {[...counts.values()].sort((a, b) => b.done - a.done).map((c, i) => (
              <Row key={i} style={{ flexWrap: 'nowrap', paddingVertical: 4, borderBottomWidth: 1, borderColor: theme.line }}>
                <T size={13} style={{ flex: 1 }}>{c.name}</T>
                {[c.done, c.part, c.skip].map((v, k) => <T key={k} size={13} style={{ width: 40, textAlign: 'right' }}>{v}</T>)}
              </Row>
            ))}
          </View>
        ) : <T muted>No logs in this range.</T>)}
      </Card>
    </View>
  );
}
