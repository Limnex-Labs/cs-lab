(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;
  var key = 'cslab_progress_v1';
  var stages = [];
  var nodes = [];
  var byId = new Map();
  var statuses = new Map();
  var listeners = new Set();
  var validStatuses = ['unstarted', 'learning', 'mastered'];

  // 基线未知时记录最终意图，unstarted 也必须覆盖存储中的旧记录。
  var pending = new Map();
  var known = readBaseline();
  var unsaved = !known;

  function readBaseline() {
    try {
      var raw = global.localStorage.getItem(key);
      if (raw === null) return true;
      var saved = JSON.parse(raw);
      if (saved?.version !== 1 || !saved.nodes || typeof saved.nodes !== 'object' ||
          Array.isArray(saved.nodes) || !Object.values(saved.nodes).every(function (value) {
            return validStatuses.includes(value);
          })) return false;
      statuses = new Map(Object.entries(saved.nodes));
      pending.forEach(applyStatus);
      return true;
    } catch (error) {
      return false; // 由 unsaved 持续提示，下一次写入前再读。
    }
  }

  function applyStatus(status, id) {
    if (status === 'unstarted') statuses.delete(id);
    else statuses.set(id, status);
  }

  function getStatus(id) { return statuses.get(id) || 'unstarted'; }

  function getSummary() {
    var result = { unsaved: unsaved, total: nodes.length, mastered: 0, learning: 0, unstarted: 0, percent: 0, byStage: {} };
    stages.forEach(function (stage) {
      result.byStage[stage.id] = { total: 0, mastered: 0, learning: 0 };
    });
    nodes.forEach(function (node) {
      var status = getStatus(node.nodeId);
      result[status] += 1;
      var stage = result.byStage[node.stageId];
      if (!stage) return;
      stage.total += 1;
      if (status !== 'unstarted') stage[status] += 1;
    });
    result.percent = result.total ? Math.round(100 * result.mastered / result.total) : 0;
    return result;
  }

  function save() {
    if (!known) known = readBaseline();
    unsaved = true;
    if (known) persist();
    var summary = getSummary();
    listeners.forEach(function (cb) {
      try { cb(summary); } catch (error) { console.error(error); }
    });
  }

  function persist() {
    try {
      global.localStorage.setItem(key, JSON.stringify({
        version: 1, updatedAt: new Date().toISOString(), nodes: Object.fromEntries(statuses)
      }));
      pending.clear();
      unsaved = false;
    } catch (error) {
      unsaved = true;
    }
  }

  CSLab.roadmap = {
    register: function (stageList, nodeList) {
      stages = stageList.slice().sort(function (a, b) { return a.order - b.order; });
      nodes = nodeList.slice().sort(function (a, b) { return a.order - b.order; });
      byId = new Map(nodes.map(function (node) { return [node.nodeId, node]; }));
    },
    getStages: function () { return stages.slice(); },
    getNodes: function () { return nodes.slice(); },
    getNodeById: function (id) { return byId.get(id) || null; },
    getNodesByTopic: function (id, submode) {
      if (id === 'circular-queue') { id = 'queue'; submode = 'circular'; }
      var related = nodes.filter(function (node) { return node.topicId === id; });
      if (submode == null) return related;
      var exact = related.filter(function (node) { return node.targetSubmode === submode; });
      return exact.length ? exact : related.filter(function (node) { return !node.targetSubmode; });
    },
    getMissingPrereqs: function (id) {
      var node = byId.get(id);
      return node ? node.prereqNodeIds.map(function (prereq) { return byId.get(prereq); })
        .filter(function (prereq) { return prereq && getStatus(prereq.nodeId) !== 'mastered'; }) : [];
    },
    getNextRecommendedNode: function () {
      return nodes.find(function (node) { return getStatus(node.nodeId) !== 'mastered'; }) || null;
    },
    validateTopology: function () {
      var inversions = [];
      nodes.forEach(function (node) {
        node.prereqNodeIds.forEach(function (prereqId) {
          var prereq = byId.get(prereqId);
          if (!prereq || prereq.order >= node.order || prereqId >= node.nodeId) {
            inversions.push({ nodeId: node.nodeId, prereqId: prereqId });
          }
        });
      });
      return { ok: inversions.length === 0, inversions: inversions };
    }
  };
  CSLab.progress = {
    getStatus: getStatus,
    setStatus: function (id, status) {
      if (!byId.has(id) || !validStatuses.includes(status)) return;
      if (!unsaved && getStatus(id) === status) return;
      pending.set(id, status);
      applyStatus(status, id);
      save();
    },
    getSummary: getSummary,
    resetAll: function () {
      // 路由已确认全量重置，即使写失败也不能再导入旧基线。
      known = true;
      pending.clear();
      statuses.clear();
      save();
    },
    onProgressChange: function (cb) {
      if (typeof cb === 'function') listeners.add(cb);
      return function () { listeners.delete(cb); };
    }
  };
})(window);
