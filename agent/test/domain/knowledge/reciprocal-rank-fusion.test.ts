import { describe, expect, it } from "vitest";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { reciprocalRankFusion } from "../../../src/domain/knowledge/reciprocal-rank-fusion.ts";

const chunk = (name: string) => Chunk.create({ documentId: `${name}.md`, content: `About ${name}`, position: 0 });

const disk = chunk("disk");
const sms = chunk("sms");
const email = chunk("email");

describe("reciprocalRankFusion", () => {
  it("puts a chunk found by both searches above the first place of only one search", () => {
    const results = reciprocalRankFusion(
      [{ chunk: sms, similarity: 0.5 }, { chunk: disk, similarity: 0.4 }],
      [email, disk],
    );

    expect(results.map((result) => result.chunk)).toEqual([disk, sms, email]);
  });

  it("adds 1 / (60 + place) for each list where the chunk appears", () => {
    const results = reciprocalRankFusion(
      [{ chunk: sms, similarity: 0.5 }, { chunk: disk, similarity: 0.4 }],
      [disk],
    );

    expect(results[0]?.chunk).toBe(disk);
    expect(results[0]?.score).toBeCloseTo(1 / 62 + 1 / 61, 10);
    expect(results[1]?.chunk).toBe(sms);
    expect(results[1]?.score).toBeCloseTo(1 / 61, 10);
  });

  it("keeps the similarity of a chunk found by both searches", () => {
    const [result] = reciprocalRankFusion([{ chunk: disk, similarity: 0.4 }], [disk]);

    expect(result?.similarity).toBe(0.4);
  });

  it("has no similarity for a chunk found only by words", () => {
    const [result] = reciprocalRankFusion([], [disk]);

    expect(result?.similarity).toBeNull();
  });

  it("recognizes the same chunk even when each search returns its own object", () => {
    const results = reciprocalRankFusion([{ chunk: chunk("disk"), similarity: 0.4 }], [chunk("disk")]);

    expect(results).toHaveLength(1);
  });

  it("returns nothing when both searches found nothing", () => {
    expect(reciprocalRankFusion([], [])).toEqual([]);
  });
});
