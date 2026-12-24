import { describe, expect, it } from "vitest";
import { seed, historical } from "../lib/seed";
import { execute } from "../lib/mutations";
import {
  emptyRubbers,
  fixtures,
  pairing,
  rubberWinner,
  standings,
  summary,
  type Data,
  type Score,
  type Encounter,
} from "../lib/tournament";
const ids = seed.teams.map((t) => t.id);
const scheduled = () => execute(seed, { kind: "fixtures", order: ids }).data;
const result = (a: number) =>
  emptyRubbers().map((r, i) => ({
    ...r,
    score: (i < a ? [15, 11] : [12, 15]) as Score,
  }));
const publish = (data: Data, e: Encounter, rubbers = result(3)) =>
  execute(data, {
    kind: "score",
    id: e.id,
    version: e.version,
    mode: "publish",
    rubbers,
  }).data;
describe("rubber scoring", () => {
  it.each([
    [[15, 13], 0],
    [[15, 14], null],
    [[16, 14], 0],
    [[17, 15], 0],
    [[18, 16], 0],
    [[16, 13], null],
    [[20, 20], null],
    [[22, 20], 0],
    [[20, 22], 1],
    [[14, 12], null],
    [[15, 15], null],
    [[0, 15], 1],
    [[15.2, 13], null],
    [[-1, 15], null],
  ])("%j gives %s", (score, winner) =>
    expect(rubberWinner(score as Score)).toBe(winner),
  );
  it.each([
    [5, 30, 0],
    [4, 25, 5],
    [3, 20, 10],
    [2, 10, 20],
    [1, 5, 25],
    [0, 0, 30],
  ])("%i rubber wins awards %i / %i points", (a, pointsA, pointsB) =>
    expect(summary(result(a)).points).toEqual([pointsA, pointsB]),
  );
  it("wins by rubbers even with negative rally points", () => {
    const rubbers = emptyRubbers().map((r, i) => ({
      ...r,
      score: (i < 3 ? [15, 13] : [0, 15]) as Score,
    }));
    expect(summary(rubbers)).toMatchObject({
      winner: 0,
      rallies: [45, 69],
      wins: [3, 2],
      points: [20, 10],
      complete: true,
    });
  });
});
describe("whole tournament", () => {
  it("generates all 21 unique pairs with seven balanced rounds", () => {
    const { encounters, byes } = fixtures(ids);
    expect(new Set(encounters.map((e) => pairing(e.a, e.b))).size).toBe(21);
    expect([...byes].sort()).toEqual([...ids].sort());
    byes.forEach((id, i) => {
      const round = encounters.filter((e) => e.round === i + 1);
      expect(round).toHaveLength(3);
      const participants = round.flatMap((e) => [e.a, e.b]);
      expect(new Set(participants).size).toBe(6);
      expect(participants).not.toContain(id);
    });
    ids.forEach((id) =>
      expect(encounters.filter((e) => e.a === id || e.b === id)).toHaveLength(
        6,
      ),
    );
  });
  it("starts at zero and ignores unfinished and cancelled fixtures", () => {
    let data = scheduled();
    const e = data.encounters[0];
    data = execute(data, {
      kind: "schedule",
      id: e.id,
      version: e.version,
      date: "",
      court: "",
      venue: "",
      operation: "cancelled",
    }).data;
    expect(
      standings(data).every(
        (r) => r.played === 0 && r.points === 0 && r.percentage === 0,
      ),
    ).toBe(true);
  });
  it("publishes once, corrects transaction input without double counting, audits old scores", () => {
    const initial = scheduled(),
      fixture = initial.encounters[0];
    const published = publish(initial, fixture);
    expect(() => publish(published, fixture)).toThrow("changed");
    const corrected = execute(published, {
      kind: "score",
      id: fixture.id,
      version: 1,
      mode: "correct",
      rubbers: result(1),
      reason: "Verified score sheet",
    });
    expect(
      standings(corrected.data).find((r) => r.team.id === fixture.a),
    ).toMatchObject({ played: 1, lost: 1, points: 5 });
    expect(corrected.entry.reason).toBe("Verified score sheet");
    expect(corrected.entry.before).toMatchObject({
      status: "complete",
      version: 1,
    });
  });
  it("handles live rallies, a stale retry, legal finish and undo", () => {
    const initial = scheduled(),
      e = initial.encounters[0],
      rubbers = emptyRubbers();
    rubbers[0].score = [14, 12];
    const live = execute(initial, {
      kind: "score",
      id: e.id,
      version: 0,
      mode: "live",
      rubbers,
    }).data;
    const rally = { kind: "rally", id: e.id, version: 1, index: 0, side: 0 };
    const added = execute(live, rally);
    expect(added.data.encounters[0].rubbers[0].score).toEqual([15, 12]);
    expect(() => execute(added.data, rally)).toThrow("changed");
    expect(() => execute(added.data, { ...rally, version: 2 })).toThrow(
      "unfinished",
    );
    expect(() =>
      execute(
        added.data,
        {
          kind: "undo",
          id: e.id,
          version: 2,
          eventVersion: 2,
          index: 0,
          side: 1,
        },
        [added.entry],
      ),
    ).toThrow("last recorded");
    const undone = execute(
      added.data,
      {
        kind: "undo",
        id: e.id,
        version: 2,
        eventVersion: 2,
        index: 0,
        side: 0,
      },
      [added.entry],
    );
    expect(undone.data.encounters[0].rubbers[0].score).toEqual([14, 12]);
    expect(standings(undone.data).every((r) => r.played === 0)).toBe(true);
  });
  it("preserves league invariants and advances winners to the final", () => {
    let data = scheduled();
    for (const e of data.encounters)
      data = publish(
        data,
        e,
        result(ids.indexOf(e.a) < ids.indexOf(e.b) ? 5 : 0),
      );
    const rows = standings(data);
    expect(rows.map((r) => r.team.id)).toEqual(ids);
    expect(
      ["played", "won", "lost", "points", "difference", "rubberWins"].map(
        (key) =>
          rows.reduce((sum, r) => sum + Number(r[key as keyof typeof r]), 0),
      ),
    ).toEqual([42, 21, 21, 630, 0, 105]);
    data = execute(data, {
      kind: "qualify",
      seeds: ids.slice(0, 4),
      reason: "",
    }).data;
    const semis = data.encounters.filter((e) => e.stage === "semi");
    expect(semis.map((e) => [e.a, e.b])).toEqual([
      [ids[0], ids[3]],
      [ids[1], ids[2]],
    ]);
    expect(data.encounters.find((e) => e.stage === "final")).toBeUndefined();
    for (const e of semis) data = publish(data, e, result(5));
    const final = data.encounters.find((e) => e.stage === "final")!;
    expect([final.a, final.b]).toEqual(ids.slice(0, 2));
    data = publish(data, final, result(4));
    expect(standings(data)).toEqual(rows);
    expect(data.encounters.reduce((n, e) => n + e.rubbers.length, 0)).toBe(120);
    expect(data.settings.status).toBe("complete");
    const [semi] = semis;
    expect(() =>
      execute(data, {
        kind: "score",
        id: semi.id,
        version: 1,
        mode: "correct",
        rubbers: result(0),
        reason: "Verified",
      }),
    ).toThrow("final pairing");
  });
  it("keeps the supplied historical table separate and in its documented order", () => {
    expect(historical.map((r) => r.team.id)).toEqual(ids);
    expect(historical.reduce((sum, r) => sum + r.points, 0)).toBe(450);
    expect(historical.reduce((sum, r) => sum + r.played, 0)).toBe(30);
    expect(historical.reduce((sum, r) => sum + r.difference, 0)).toBe(0);
    expect(standings(seed).every((r) => !r.played)).toBe(true);
  });
  it("rejects duplicate historical pairings and generates only the missing fixtures", () => {
    const record = { a: ids[0], b: ids[1], rubbers: result(3) };
    const command = {
      kind: "import",
      records: [record],
      reason: "Verified score sheet",
    };
    const imported = execute(seed, command).data;
    expect(() =>
      execute(imported, {
        ...command,
        records: [{ ...record, b: record.a, a: record.b }],
      }),
    ).toThrow("unique pairing");
    const data = execute(imported, { kind: "fixtures", order: ids }).data;
    expect(data.encounters).toHaveLength(21);
    expect(data.encounters[0]).toMatchObject({
      id: imported.encounters[0].id,
      status: "complete",
      rubbers: record.rubbers,
    });
    expect(data.encounters[0].round).toBeGreaterThan(0);
  });
  it("blocks overlapping team and court bookings", () => {
    const data = scheduled(),
      [a, b] = data.encounters,
      date = "2026-12-30T14:00:00+05:30";
    const request = {
      kind: "schedule",
      version: 0,
      date,
      court: "1",
      venue: "Main court",
      operation: "scheduled",
    };
    const booked = execute(data, { ...request, id: a.id }).data;
    expect(() => execute(booked, { ...request, id: b.id })).toThrow(
      "Schedule conflict",
    );
  });
});
