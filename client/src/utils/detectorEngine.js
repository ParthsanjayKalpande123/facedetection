export const normalizeScores = (input) => {
  const anxious = Math.max(0, Math.min(1, input.anxious));
  const confused = Math.max(0, Math.min(1, input.confused));
  const proud = Math.max(0, Math.min(1, input.proud));
  return { anxious, confused, proud };
};

export const getDominant = (scores) => {
  const list = [
    ["Anxious", scores.anxious],
    ["Confused", scores.confused],
    ["Proud", scores.proud],
  ];
  return list.sort((a, b) => b[1] - a[1])[0][0];
};

export const buildSummary = (timeline) => {
  if (!timeline.length) {
    return {
      dominantEmotion: "Neutral",
      finalAnxious: 0,
      finalConfused: 0,
      finalProud: 0,
      confidenceOverallAvg: 0,
      framesAnalyzed: 0,
      sessionDurationSec: 0,
    };
  }

  const totals = timeline.reduce(
    (acc, item) => {
      acc.anxious += item.anxious;
      acc.confused += item.confused;
      acc.proud += item.proud;
      acc.overall += item.overall;
      acc.dom[item.emotion] = (acc.dom[item.emotion] || 0) + 1;
      return acc;
    },
    { anxious: 0, confused: 0, proud: 0, overall: 0, dom: {} }
  );

  const total = timeline.length;
  const start = new Date(timeline[0].timestamp).getTime();
  const end = new Date(timeline[total - 1].timestamp).getTime();
  const dominantEmotion = Object.entries(totals.dom).sort((a, b) => b[1] - a[1])[0][0];

  return {
    dominantEmotion,
    finalAnxious: (totals.anxious / total) * 100,
    finalConfused: (totals.confused / total) * 100,
    finalProud: (totals.proud / total) * 100,
    confidenceOverallAvg: totals.overall / total,
    framesAnalyzed: total,
    sessionDurationSec: Math.round((end - start) / 1000),
  };
};
