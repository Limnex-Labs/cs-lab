import {auditFrames} from './lib/audit-frames.mjs';
import { nonBlank, registrationErrors } from './check-metadata.mjs';
import { isMain, runCli } from './verify-all.mjs';

const sorting = new Set(['simple-sorting','merge-sort','quick-sort','linear-sorting','heap-sort']);

// 独立算例不依赖预设的期望文案，也不计入页面预设覆盖数。
const answers = {
  dijkstra: ['不可达', 'naive', { graph: { nodes: ['A','B','C'], edges: [{u:0,v:1,w:3}] }, start:'A' },
    (_, vars) => vars['dist[B]'] === '3' && vars['dist[C]'] === '∞'],
  'knapsack-dp': ['零容量', '01', { items: { capacity:0, weights:[1], values:[7] } },
    stage => stage.table?.cells[1][0].text === 0],
  'big-integer': ['进位','add',{a:'9999',b:'1'}, (_, vars) => vars['结果'] === '10000'],
  kmp: ['重叠', undefined, {text:'aaaaa',pattern:'aaa'}, (_, vars) => vars['匹配起点'] === '0、1、2'],
};

function checkAnswer(id, build, errors) {
  if (!Object.hasOwn(answers,id)) return;
  const [name, submode, input, verify] = answers[id];
  try {
    const last = build(structuredClone(input), { submode, maxSteps:2000 }).frames.at(-1);
    const vars = Object.fromEntries(last.auxState.variables.map(v => [v.name, v.value]));
    if (!verify(last.stageState, vars)) errors.push(id + ' ' + name + ' 结果错误');
  } catch (error) {
    errors.push(id + ' ' + name + ' 校验异常 ' + error.message);
  }
}

function checkLimits(build, input, submode, n, label, errors) {
  for (const maxSteps of [0,1,n-1,n]) {
    try {
      const tape = build(structuredClone(input), { submode, maxSteps });
      if (tape.truncated && !/截断，尚未完成。$/.test(tape.frames.at(-1)?.explanation)) {
        errors.push(label+' maxSteps='+maxSteps+' 截断解说误报完成');
      }
      if (tape.frames.length !== maxSteps + 1 || tape.truncated !== (maxSteps < n) ||
          tape.frames.some((f,i) => f.stepIndex !== i)) {
        errors.push(label + ' maxSteps=' + maxSteps + ' 帧数、stepIndex 或截断状态错误');
      }
    } catch (error) {
      errors.push(label + ' maxSteps=' + maxSteps + ' 生成异常 ' + error.message);
    }
  }
}

export function check(data, { strict, topic } = {}) {
  const { topics, algoBuilders } = data;
  const errors = strict ? registrationErrors(data,topic) : [];
  if (errors.length) return { summary:'帧注册不完整', errors };
  const index = new Map((data.topicIndex ?? []).filter(Boolean).map(t => [t.id,t]));
  if (strict && topic && index.get(topic)?.kind === 'ds') {
    return { summary:topic + ' 为数据结构，算法帧检查不适用（SKIP）。', errors };
  }
  const details = new Map(topics.filter(Boolean).map((entry) => [entry.id, entry]));
  const builders = [...algoBuilders].filter(([id]) => !topic || id === topic);
  for (const [id, detail] of details) {
    if ((!topic || id === topic) && detail.kind === 'algo' && !algoBuilders.has(id)) {
      errors.push(`算法 ${id} 缺少 buildFrames 生成器`);
    }
  }
  if (strict && !topic && !builders.length && !errors.length) errors.push('严格模式要求算法帧生成器已注册');

  let presetsRun = 0, sorted = 0, limits = 0;
  for (const [id, buildFrames] of builders) {
    const presets = details.get(id)?.presets;
    if (typeof buildFrames !== 'function' || !Array.isArray(presets) || !presets.length) {
      errors.push(`${id} 缺少有效的 buildFrames 或预设列表`);
      continue;
    }
    checkAnswer(id, buildFrames, errors);
    const modes = (index.get(id)?.submodes ?? details.get(id)?.submodes ?? []).map(m => m.key);
    if (!modes.length) modes.push(undefined);
    const samples = [];
    for (const submode of modes) {
      const available = presets.filter(p => !p?.submode || p.submode === submode);
      if (!available.length) errors.push(id + '/' + submode + ' 缺少预设');
      for (const preset of available) samples.push({ submode, preset });
    }
    for (const p of presets) {
      if (p?.submode && !modes.includes(p.submode)) errors.push(id + '/' + p.submode + ' 预设模式无效');
    }
    let checkedLimits = false;
    for (const [i, {submode, preset}] of samples.entries()) {
      const label = [id, submode ?? 'default', preset?.id ?? '预设 ' + (i + 1)].join('/');
      if (!preset?.input || typeof preset.input !== 'object' || Array.isArray(preset.input)) {
        errors.push(`${label} 缺少有效的预设输入`);
        continue;
      }
      let tape;
      try {
        // 按 FrameTape 生成契约，通过 options 传递子模式和步数上限。
        const options = { maxSteps: 2000, submode };
        presetsRun += 1;
        tape = buildFrames(structuredClone(preset.input), options);
      } catch (error) {
        errors.push(`${label} 生成帧时抛出异常 ${error?.message ?? String(error)}`);
        continue;
      }

      if (!Array.isArray(tape?.frames) || tape.frames.length < 2) {
        errors.push(`${label} 至少须生成 2 帧`);
        continue;
      }
      if (!checkedLimits) {
        checkLimits(buildFrames, preset.input, submode, tape.frames.length - 1, label, errors);
        checkedLimits = true;
        limits++;
      }
      if (sorting.has(id)) {
        const expected = Array.isArray(preset.input.values) ? [...preset.input.values].sort((a,b) => a - b) : null;
        const items = tape.frames.at(-1)?.stageState?.main?.items;
        if (!expected || !Array.isArray(items) || items.length !== expected.length || expected.some((v,i) => items[i]?.value !== v)) {
          errors.push(label + ' 排序末帧与独立排序结果不符');
        }
        sorted++;
      }
      if (tape.truncated !== false) errors.push(`${label} 的 truncated 必须为 false`);
      if (!Array.isArray(tape.pseudoCode) || !tape.pseudoCode.length || !tape.pseudoCode.every((line) => typeof line === 'string')) {
        errors.push(`${label} 缺少有效的 pseudoCode 行数组`);
        continue;
      }
      for (const [index, frame] of tape.frames.entries()) {
        if (frame?.stepIndex !== index) errors.push(label + ' stepIndex 不连续，应为 ' + index);
        if (!nonBlank(frame?.explanation)) errors.push(`${label} 第 ${index + 1} 帧缺少解说`);
        const lines = frame?.activePseudoLines;
        if (!Array.isArray(lines) || !lines.every((line) => Number.isInteger(line) && line >= 1 && line <= tape.pseudoCode.length)) {
          errors.push(`${label} 第 ${index + 1} 帧的 activePseudoLines 必须为 1–${tape.pseudoCode.length} 的行号数组`);
        }
      }
    }
  }
  if (strict && !presetsRun) errors.push((topic || '全部算法') + ' 缺少有效生成器或可运行预设');
  let review='';
  if (strict) {
    try { review=auditFrames(data,topic,errors); }
    catch(e) { errors.push('步骤核查 '+e.message); }
  }
  return { summary: `检查 ${builders.length} 个生成器，运行 ${presetsRun} 组预设，独立排序 ${sorted} 组，步数边界 ${limits} 个生成器。${review}`, errors };
}

if (isMain(import.meta.url)) void runCli(undefined, 'frames');
