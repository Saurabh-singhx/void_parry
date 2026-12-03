import { describe, expect, it } from 'vitest';
import { buildLabSequence, getLabCatalog } from './LabScenarios.ts';

describe('Void Parry LabScenarios', () => {
  it('exposes the complete catalog of mechanics, projectiles, and states', () => {
    const cat = getLabCatalog();
    expect(cat.parries.length).toBe(8);
    expect(cat.outcomes.length).toBe(6);
    expect(cat.awakened.length).toBe(5);
    expect(cat.projectiles.map((p) => p.id)).toEqual([
      'asteroid',
      'shard',
      'heavy',
      'core',
      'cone',
      'tire',
      'barrel',
      'sign',
      'hydrant',
      'sawblade',
      'vending',
      'cryospike',
      'drone',
      'anvil',
      'turbine',
      'satellite',
      'prism',
    ]);
    expect(cat.states.length).toBe(8);
  });

  it('builds a deterministic 3-hit parry chain cycling parry_1 -> parry_2 -> parry_3', () => {
    const seq = buildLabSequence({
      category: 'parry',
      id: 'parry_combo_3',
      mapId: 'void',
      platform: 'desktop',
    });

    const swings = seq.frames.flatMap((f) =>
      f.events.filter((e) => e.type === 'swing_start').map((e) => e.swingType),
    );
    expect(swings).toEqual(['parry_1', 'parry_2', 'parry_3']);

    const contacts = seq.frames.flatMap((f) => f.events.filter((e) => e.type === 'contact'));
    expect(contacts.length).toBe(3);
    expect(contacts.every((c) => c.outcome === 'parry')).toBe(true);
    expect(seq.frames[seq.frames.length - 1]!.streak).toBe(3);
  });

  it('triggers awakened_start on the 8th parry in awakened_transform', () => {
    const seq = buildLabSequence({
      category: 'awakened',
      id: 'awakened_transform',
      mapId: 'rooftop',
      platform: 'desktop',
    });

    const hasTransform = seq.frames.some((f) => f.events.some((e) => e.type === 'awakened_start'));
    expect(hasTransform).toBe(true);
    expect(seq.frames.some((f) => f.isTransformPaused)).toBe(true);
    expect(seq.frames[seq.frames.length - 1]!.isAwakened).toBe(true);
  });

  it('converts an early block into a full parry while awakened', () => {
    const seq = buildLabSequence({
      category: 'awakened',
      id: 'awakened_convert',
      mapId: 'desert',
      platform: 'desktop',
    });

    const contact = seq.frames.flatMap((f) => f.events).find((e) => e.type === 'contact');
    expect(contact).toBeDefined();
    if (contact && contact.type === 'contact') {
      expect(contact.outcome).toBe('parry');
      expect(contact.rawOutcome).toBe('block');
      expect(contact.convertedByAwakened).toBe(true);
    }
  });

  it('respects spawnAngleDeg and pressDeltaMs overrides using real combat rules', () => {
    // 95° angle is outside the 70° facing cone -> whiff then miss
    const coneWhiff = buildLabSequence({
      category: 'projectile',
      id: 'core',
      mapId: 'void',
      platform: 'desktop',
      spawnAngleDeg: 95,
      pressDeltaMs: 60,
    });
    expect(coneWhiff.frames.some((f) => f.events.some((e) => e.type === 'whiff'))).toBe(true);
    expect(coneWhiff.frames.some((f) => f.events.some((e) => e.type === 'miss'))).toBe(true);

    // +200ms delta inside cone -> early block
    const blockSeq = buildLabSequence({
      category: 'projectile',
      id: 'heavy',
      mapId: 'void',
      platform: 'desktop',
      spawnAngleDeg: 0,
      pressDeltaMs: 200,
    });
    const contact = blockSeq.frames.flatMap((f) => f.events).find((e) => e.type === 'contact');
    expect(contact?.type).toBe('contact');
    if (contact?.type === 'contact') {
      expect(contact.outcome).toBe('block');
    }
  });

  it('produces identical frame sequences across repeated builds', () => {
    const a = buildLabSequence({ category: 'parry', id: 'parry_heavy', mapId: 'arctic', platform: 'mobile' });
    const b = buildLabSequence({ category: 'parry', id: 'parry_heavy', mapId: 'arctic', platform: 'mobile' });
    expect(a.frames.length).toBe(b.frames.length);
    expect(a.keyFrames).toEqual(b.keyFrames);
    expect(a.frames[a.frames.length - 1]!.score).toBe(b.frames[b.frames.length - 1]!.score);
  });
});
