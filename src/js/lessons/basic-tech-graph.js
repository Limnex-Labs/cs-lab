(function (CSLab) {
  'use strict';
  Object.assign(CSLab.guidedLessons || (CSLab.guidedLessons = {}), {
    "prefix-sum": {
      "study": {
        "analogy": "里程牌对应前缀值，两站间路程对应读数差",
        "limit": "实际里程单调递增，含负数的前缀值能下降",
        "mistakes": [
          "查闭段直接减两端？[2,5] 查首项会得到 0，右端要加一",
          "矩形只减上方左方？2×2 全一取右下会得到 0，应补回左上"
        ],
        "question": "空前缀为何是 0？",
        "reason": "没有元素参与求和，零能保持第一项原值。",
        "modes": {
          "1d": {
            "cost": "n 次累加建表 O(n)，额外 O(n)，静态闭段两次读取查询 O(1)",
            "start": "[2,−1,4] 先放 P[0]=0",
            "turn": "依次得 2、1、5",
            "result": "下标 1 到 2 的和为 5−2=3",
            "meaning": "累加前缀",
            "trigger": "2",
            "anchors": {
              "cpp.customCode": "    for (std::size_t i = 0; i < a.size(); ++i) p[i + 1] = p[i] + a[i];",
              "python.customCode": "        p.append(p[-1] + value)",
              "cpp.builtinCode": "    std::partial_sum(a.begin(), a.end(), p.begin() + 1);",
              "python.builtinCode": "    return list(accumulate(a, initial=0))"
            }
          },
          "2d": {
            "cost": "R 行 C 列每格常数次容斥，预处理时间与空间 O(RC)，矩形四角查询 O(1)",
            "start": "矩阵 [[1,2],[3,4]] 补零边",
            "turn": "全矩形和 10，上行和 3，左列和 4",
            "result": "右下格为 10−3−4+1=4",
            "meaning": "二维容斥，内置示例仅演示一维基础",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "    return p[r2 + 1][c2 + 1] - p[r1][c2 + 1] - p[r2 + 1][c1] + p[r1][c1];",
              "python.customCode": "    return p[r2 + 1][c2 + 1] - p[r1][c2 + 1] - p[r2 + 1][c1] + p[r1][c1]",
              "cpp.builtinCode": "    std::partial_sum(a.begin(), a.end(), p.begin() + 1);",
              "python.builtinCode": "    return list(accumulate(a, initial=0))"
            }
          }
        }
      },
      "concept": "反复询问静态数组的区间和时，可以把重复累加提前做一次。令 P[0]=0、P[i] 表示前 i 项之和；零基半开区间 [l,r) 的和是 P[r]−P[l]。二维版本按容斥扣掉多算区域。",
      "implementations": [
        {
          "name": "逐项求和",
          "cost": "每次 O(r−l)，额外 O(1)",
          "tradeoff": "查询少、更新频繁，直接读当前数组更方便。"
        },
        {
          "name": "静态前缀和",
          "cost": "预处理 O(n)，查询 O(1)，额外 O(n)",
          "tradeoff": "查询多且只读。改单点会影响之后所有前缀。"
        },
        {
          "name": "树状数组",
          "cost": "点更新与区间和查询 O(log n)",
          "tradeoff": "需要交替更新和查询时使用，代价是实现更复杂。"
        }
      ],
      "exercise": {
        "title": "温度变化的区间和",
        "prompt": "变化量 [3, −2, 4, 1]。求零基 [1,3) 的总变化。",
        "steps": [
          "从空前缀开始累加，P=[0,3,1,5,6]。",
          "取 P[3]−P[1]=5−3=2，恰好覆盖 −2、4。",
          "若题目改成闭区间 [1,3]，则计算 P[4]−P[1]=3。"
        ]
      },
      "checks": [
        {
          "question": "为什么从 P[0]=0 开始？",
          "answer": "从下标 0 开始的区间无需特殊分支；[0,r) 等于 P[r]−P[0]。"
        },
        {
          "question": "有负数还能求区间和吗？",
          "answer": "能。相减只依赖加法与抵消；只有把前缀数组当成有序数组二分时，才需要额外的单调性。"
        }
      ]
    },
    "two-pointers": {
      "study": {
        "analogy": "书架两端的书签对应左右指针，留下的书段对应候选集",
        "limit": "书签能随意跳，线性扫描靠每次单向淘汰候选",
        "mistakes": [
          "无序也可以找和？[4,1,3] 求 4 会错过 1 与 3，须先保证有序",
          "写完去重就读全数组？[2,2] 的有效长度仅 1，尾部是旧数据"
        ],
        "question": "只有一个 4 能凑 8 吗？",
        "reason": "不能，两端必须来自不同位置。",
        "modes": {
          "opposite": {
            "cost": "有序 n 项，两端每次至少缩小一个位置，时间 O(n)，下标额外 O(1)",
            "start": "[1,4,7] 找 11",
            "turn": "1+7 偏小，排除 1",
            "result": "4+7 命中下标 1、2",
            "meaning": "比较两端元素之和与目标值",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "        const auto sum = a[l] + a[r];",
              "python.templateCode": "        total = a[l] + a[r]"
            },
            "actions": {
              "reverse": {
                "meaning": "交换左右端点的元素",
                "anchors": {
                  "cpp.templateCode": "        std::swap(a[l], a[r]);",
                  "python.templateCode": "        a[l], a[r] = a[r], a[l]"
                }
              }
            }
          },
          "fast-slow": {
            "cost": "n 项按序扫描，每项最多写一次，时间 O(n)，原地覆盖额外 O(1)",
            "start": "[1,1,4] 慢指针从 0 起",
            "turn": "首个 1 写入，第二个 1 跳过",
            "result": "再写 4，有效前缀 [1,4]",
            "meaning": "保留新值",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "        if (slow == 0 || value != a[slow - 1]) a[slow++] = value;",
              "python.templateCode": "            a[slow] = value"
            }
          }
        }
      },
      "concept": "双指针通过一个可证明的淘汰规则缩小搜索范围。对有序数组的两数之和，和太小就移动左端，和太大就移动右端；被移走的位置与剩余任何位置都无解。",
      "implementations": [
        {
          "name": "枚举两下标",
          "cost": "O(n²) 时间，O(1) 额外空间",
          "tradeoff": "不依赖顺序，容易验证。"
        },
        {
          "name": "相向双指针",
          "cost": "已排序时 O(n) 时间，O(1) 额外空间",
          "tradeoff": "需要有序；若先排序，通常总时间 O(n log n)，保留原下标需另外记录。"
        },
        {
          "name": "哈希查补数",
          "cost": "期望 O(n) 时间，O(n) 空间",
          "tradeoff": "无需排序，适合保留原下标；哈希代价依赖实现。"
        }
      ],
      "exercise": {
        "title": "从两端找目标和",
        "prompt": "有序数组 [1,3,4,6,10] 中找两项相加为 10。",
        "steps": [
          "先算 1+10=11，太大，因此 10 配任何剩余数都不行，右端左移到 6。",
          "1+6=7，太小，因此 1 配任何剩余数都不行，左端移到 3。",
          "3+6=9，左端移到 4；4+6=10，找到下标 2 和 3。"
        ]
      },
      "checks": [
        {
          "question": "和太小为什么不移动右端？",
          "answer": "右端向左只会令和不增；此时应该排除过小的左端。"
        },
        {
          "question": "能在无序数组照搬吗？",
          "answer": "不能直接照搬；左右移动后数值没有单调变化。"
        }
      ]
    },
    "sliding-window": {
      "study": {
        "analogy": "伸缩镜框对应窗口，框内物品的总价对应维护的和",
        "limit": "镜框可任意退回，双指针线性界依赖两个端点只前进",
        "mistakes": [
          "可随意加入负数？[−2,5] 求至少 5 会漏掉单个 5，应改用前缀与单调队列",
          "达标只缩一次？[1,1,7] 求 7 仍可缩到一项，应循环检查"
        ],
        "question": "总和不足怎么办？",
        "reason": "非负数组中任何窗口都不会更大，故无解。",
        "modes": {
          "default": {
            "cost": "n 个非负数各进窗一次、出窗至多一次，时间 O(n)，只存和与端点额外 O(1)",
            "start": "[1,4,7] 求和至少 9，空窗和 0",
            "turn": "扩至 12，移去 1 仍有 11",
            "result": "再移去 4 就不足，最短为 2",
            "meaning": "纳入右端",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "        sum += a[r];",
              "python.templateCode": "        total += value"
            }
          }
        }
      },
      "concept": "滑动窗口跟踪一个连续区间。右端加入新元素、左端删除旧元素，并更新窗口状态。定长窗口靠长度移动；变长窗口还需要条件随扩张和收缩有足够规律，才能安全丢掉边界。",
      "implementations": [
        {
          "name": "每窗重算",
          "cost": "n 个元素、窗长 k：O(nk) 时间",
          "tradeoff": "适合验证小样例；状态不容易增量维护时可作为基线。"
        },
        {
          "name": "定长滚动更新",
          "cost": "可 O(1) 加删时总时间 O(n)",
          "tradeoff": "窗口和减去离开项、加上进入项；含负数也成立。"
        },
        {
          "name": "变长窗口",
          "cost": "每端最多移动 n 次，状态操作均摊 O(1) 时 O(n)",
          "tradeoff": "例如非负数组中求和至少为 S 的最短区间；带负数时不能使用相同收缩规则。"
        }
      ],
      "exercise": {
        "title": "最短合格区间",
        "prompt": "非负数组 [2,1,3,2]，找和至少为 5 的最短连续区间。",
        "steps": [
          "扩张至 [2,1,3]，和 6，记长度 3；去掉 2 后和 4，停止收缩。",
          "加入最后一个 2，区间 [1,3,2] 的和是 6；去掉 1 后 [3,2] 的和仍为 5，更新为长度 2。",
          "去掉 3 后和 2，不达标。最长单项值只有 3，长度 2 已是最优。"
        ]
      },
      "checks": [
        {
          "question": "定长求和遇到负数还能滑动吗？",
          "answer": "能；只需要准确减去旧值、加上新值。"
        },
        {
          "question": "为什么变长求最短区间时要警惕负数？",
          "answer": "删左端负数反而会增大和。如 [−2,5]、S=4，整体不达标但去掉 −2 就达标；只在达标时收缩会漏解。"
        }
      ]
    },
    "binary-search": {
      "study": {
        "analogy": "翻字典的页码对应搜索位置，中缝对应切分点",
        "limit": "字典按词序排列，答案二分只要求判定结果单调",
        "mistakes": [
          "相等就返回左界？[1,2,2] 中的命中未必是第一个，应继续往左压",
          "右界总能读？[1] 找大于 1 返回长度 1，访问前先判界"
        ],
        "question": "空数组的插入点在哪？",
        "reason": "在 0，因为半开区间一开始就是空的。",
        "modes": {
          "exact": {
            "cost": "有序 n 项，每次折半只做常数比较，最坏时间 O(log n)，迭代额外 O(1)",
            "start": "[1,4,4,7] 查 4，区间 [0,4)",
            "turn": "中点为 2，值等于目标",
            "result": "命中 2，未必最左",
            "meaning": "核对命中，源码以左界复核存在性",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "    return i < static_cast<int>(a.size()) && a[i] == x ? i : -1;",
              "python.customCode": "    return i if i < len(a) and a[i] == x else -1",
              "cpp.builtinCode": "    const auto lo = std::lower_bound(a.begin(), a.end(), 2);",
              "python.builtinCode": "    return bisect_left(a, x), bisect_right(a, x)"
            }
          },
          "lower-bound": {
            "cost": "有序 n 项，以小于为分界，每次排除半段，时间 O(log n)，额外 O(1)",
            "start": "[1,4,4,7] 找首个不小于 4",
            "turn": "中点相等就保留左侧候选",
            "result": "首个位置为 1",
            "meaning": "左边界判定",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "        if (a[mid] < x || (upper && a[mid] == x)) l = mid + 1;",
              "python.customCode": "        if a[mid] < x or (upper and a[mid] == x):",
              "cpp.builtinCode": "    const auto lo = std::lower_bound(a.begin(), a.end(), 2);",
              "python.builtinCode": "    return bisect_left(a, x), bisect_right(a, x)"
            }
          },
          "upper-bound": {
            "cost": "有序 n 项，把相等项也划到左侧，每轮折半，时间 O(log n)，额外 O(1)",
            "start": "[1,4,4,7] 找首个大于 4",
            "turn": "下标 2 等于 4，左界移到 3",
            "result": "返回 3，对应 7",
            "meaning": "右边界判定",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "        if (a[mid] < x || (upper && a[mid] == x)) l = mid + 1;",
              "python.customCode": "        if a[mid] < x or (upper and a[mid] == x):",
              "cpp.builtinCode": "    const auto hi = std::upper_bound(a.begin(), a.end(), 2);",
              "python.builtinCode": "    return bisect_left(a, x), bisect_right(a, x)"
            }
          },
          "answer": {
            "cost": "n 件总重 S，运力越大所需天数不增，每次模拟 O(n)，时间 O(n log(S+1))，额外 O(1)",
            "start": "[2,4,3] 两天运完，下界 4 上界 9",
            "turn": "运力 5 需三天，6 可前两件同送",
            "result": "最小运力为 6",
            "meaning": "运力可行，保留当前上界候选并继续向下试探",
            "trigger": "3",
            "difference": "库示例只查有序数组，没有模拟装运天数或收缩运力上界。请切换到底层手写实现查看该分支。",
            "anchors": {
              "cpp.customCode": "        if (used <= days) r = mid;",
              "python.customCode": "        if used <= days:"
            }
          }
        }
      },
      "concept": "二分搜索保留一个仍可能包含答案的区间。找第一个满足条件的位置，需要条件在下标上呈“先假后真”；用半开 [lo,hi) 时，把 n 当成无答案的位置。",
      "implementations": [
        {
          "name": "线性查找",
          "cost": "O(n) 时间，O(1) 空间",
          "tradeoff": "无需排序，也不要求谓词单调。"
        },
        {
          "name": "二分找下界",
          "cost": "随机访问且谓词 O(1) 时 O(log n) 时间",
          "tradeoff": "返回第一个不小于目标的位置，可区分有重复和不存在。"
        },
        {
          "name": "二分答案",
          "cost": "O(log(搜索范围) × 单次判定代价)",
          "tradeoff": "答案可能不在数组里，但必须能证明可行性谓词单调。"
        }
      ],
      "exercise": {
        "title": "在重复元素中找第一个 4",
        "prompt": "数组 [1,4,4,7,9]。用半开边界找第一个值 ≥4 的下标。",
        "steps": [
          "lo=0、hi=5。mid=2，值 4 达标，但可能还有更靠左的，令 hi=2。",
          "mid=1，值 4 达标，令 hi=1；mid=0，值 1 不达标，令 lo=1。",
          "lo=hi=1。下界为 1，且该位置等于目标，故第一次出现的下标是 1。"
        ]
      },
      "checks": [
        {
          "question": "目标比所有元素都大时返回什么？",
          "answer": "返回 n；它是合法插入位置，但不是可读取的数组下标。"
        },
        {
          "question": "为什么找到相等不能立刻结束？",
          "answer": "若有重复值，相等的 mid 未必是最左；找下界时继续保留左侧。"
        }
      ]
    },
    "coordinate-compression": {
      "study": {
        "analogy": "运动员成绩对应原值，按不同成绩排出的名次对应压缩坐标",
        "limit": "现实比赛同分会跳名次，这里相邻不同值的编号只差一",
        "mistakes": [
          "排名保距离？1 与 100 差 99，压缩后仅差 1，算长度须回查原值",
          "重复值各占一格？[5,5] 应同为 0，先去重再定位"
        ],
        "question": "只有负数能排吗？",
        "reason": "能，排序与二分都只依赖大小关系。",
        "modes": {
          "default": {
            "cost": "n 项复制排序再逐个二分，时间 O(n log n)，副本与排名额外 O(n)",
            "start": "[4,1,4,0] 从 0 编号",
            "turn": "去重表 [0,1,4]",
            "result": "原序排名 [2,1,2,0]",
            "meaning": "按原值查排名",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "        ranks.push_back(static_cast<int>(std::lower_bound(keys.begin(), keys.end(), value) - keys.begin()));",
              "python.templateCode": "    return [bisect_left(keys, value) for value in a]"
            }
          }
        }
      },
      "concept": "把实际值按顺序映射到连续编号；同值同编号，大小关系保留，原始距离不保留。常用来让稀疏大坐标适合数组、树状数组等按下标访问的结构。",
      "implementations": [
        {
          "name": "按原值直接开数组",
          "cost": "O(U) 空间，U 是坐标范围；访问 O(1)",
          "tradeoff": "坐标小而密集最省事；范围巨大时浪费空间。"
        },
        {
          "name": "排序、去重、二分找编号",
          "cost": "预处理 O(n log n)，单查 O(log n)，额外 O(k)",
          "tradeoff": "适合批量已知的坐标，k 为不同值数；可另建映射以期望 O(1) 查编号。"
        },
        {
          "name": "有序结构保留原坐标",
          "cost": "单次插入/查找通常 O(log k)",
          "tradeoff": "坐标在线到来、无法提前离散化时更灵活；如需排名须维护子树计数等额外信息。"
        }
      ],
      "exercise": {
        "title": "把稀疏坐标映射成数组下标",
        "prompt": "坐标依次为 [1000000,−8,40,−8]，用零基编号。",
        "steps": [
          "排序得到 [−8,−8,40,1000000]，去重后是 [−8,40,1000000]。",
          "依次给三种值编号 0、1、2，原序列变为 [2,0,1,0]。",
          "编号差 1 并不代表原坐标差 1，例如 40−(−8)=48。"
        ]
      },
      "checks": [
        {
          "question": "两个相等值能分到不同编号吗？",
          "answer": "基本离散化不能，否则相等关系会丢失。"
        },
        {
          "question": "怎样从编号还原原值？",
          "answer": "用排序去重后的词典查表；例如编号 1 对应 40。"
        }
      ]
    },
    "greedy": {
      "study": {
        "analogy": "同一间会议室对应独占资源，预约单对应时间区间",
        "limit": "实际会议有收益差异，按结束时间选择只保证数量最多",
        "mistakes": [
          "开始最早最好？[0,8) 会挡住 [1,2)、[2,3)，应先看结束时间",
          "端点相碰也冲突？[1,2)、[2,4) 可相接，半开段允许等号"
        ],
        "question": "没有预约时选几场？",
        "reason": "零场，空集已是最大可行方案。",
        "modes": {
          "default": {
            "cost": "n 个半开区间，排序 O(n log n) 主导后续线性扫描，输出及排序副本占 O(n)",
            "start": "[1,3)、[2,5)、[3,6) 按结束排",
            "turn": "先取第一场，第二场冲突",
            "result": "第三场恰可衔接，选 2 场",
            "meaning": "更新可用时间",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "            last_end = activity.second;",
              "python.templateCode": "            last_end = end"
            }
          }
        }
      },
      "concept": "贪心每步作一个局部选择；关键是证明这个选择可以出现在某个最优解里，且留下的子问题仍适合重复同样的规则。区间选最多个时，最早结束的活动为后续留下最多时间。",
      "implementations": [
        {
          "name": "枚举全部可行子集",
          "cost": "最坏 O(2ⁿ) 个子集",
          "tradeoff": "小数据好验证；不依赖贪心规则。"
        },
        {
          "name": "按结束时间排序并选择",
          "cost": "排序 O(n log n)，扫描 O(n)",
          "tradeoff": "适合每项价值相同、目标是最大数量的互不冲突区间。"
        },
        {
          "name": "带权区间动态规划",
          "cost": "排序与找兼容前驱 O(n log n)，状态 O(n)",
          "tradeoff": "目标为总价值时，即使早结束也可能因价值太低而不是最优。"
        }
      ],
      "exercise": {
        "title": "选出最多场活动",
        "prompt": "半开区间 A=[1,3)、B=[2,4)、C=[3,5)、D=[0,6)、E=[5,7)。",
        "steps": [
          "按结束时间排 A、B、C、D、E。先选 A，下一项起点须 ≥3。",
          "B 起点 2 不合格；选 C，下一项起点须 ≥5；跳过 D，选 E。",
          "得到 A、C、E 共 3 项。用 A 替换任一最优方案的首项不会让后续更晚开始，因此可以重复这个选择。"
        ]
      },
      "checks": [
        {
          "question": "若 A、C、E 各值 1，而 D 值 10，答案还是 3 项吗？",
          "answer": "若目标改为总价值，选择 D 得 10，高于三项共 3；同一规则失效。"
        },
        {
          "question": "[1,3] 与 [3,5] 能一起选吗？",
          "answer": "要看端点定义。闭区间共享端点 3；本例是半开区间，因此可以一起选。"
        }
      ]
    },
    "dfs-bfs": {
      "study": {
        "analogy": "探洞时的路口对应顶点，粉笔记号对应已发现集合",
        "limit": "实地返程需要路，递归返回只需弹栈，有向边不必反向存在",
        "mistakes": [
          "出队再标记？A 和 B 同层且都指向 C 会排入两份 C，发现即标记",
          "最少跳等于最省钱？直达费 9、两跳各 1 时直达更贵，改按权松弛"
        ],
        "question": "孤立起点能访问几个点？",
        "reason": "只有自己，第一轮就找不到出边。",
        "modes": {
          "dfs": {
            "cost": "邻接表有 V 点 E 边，标记后每点至多进栈一次，每条出边扫描一次，时间 O(V+E)，标记与最深递归栈 O(V)",
            "start": "从 A 按 AB、AC、BD 深搜",
            "turn": "B 先深入 D，返回后才轮到 C",
            "result": "访问序 A B D C",
            "meaning": "沿树边深入",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "        if (!seen[v]) dfs(graph, v, seen, order);",
              "python.templateCode": "                visit(v)"
            }
          },
          "bfs": {
            "cost": "邻接表有 V 点 E 边，每点至多入队一次，出边共扫至多 E 次，时间 O(V+E)，标记与队列额外 O(V)。等权时按层首次发现即得到最少边数路径",
            "start": "A 起按 AB、AC、BD 广搜",
            "turn": "B、C 同在第 1 层",
            "result": "D 经 B 在第 2 层",
            "meaning": "给新邻点定层",
            "trigger": "5",
            "anchors": {
              "cpp.templateCode": "            dist[v] = dist[u] + 1;",
              "python.templateCode": "                dist[v] = dist[u] + 1"
            }
          }
        }
      },
      "concept": "两种遍历都沿边探索，通常为顶点维护访问状态。DFS 用递归调用栈或显式栈深入；BFS 用队列分层，在边等价时首次到达记录最少边数。",
      "implementations": [
        {
          "name": "深度优先搜索",
          "cost": "邻接表 O(V+E) 时间，O(V) 辅助空间",
          "tradeoff": "适合连通性、环检测等追踪路径结构的问题；递归版注意调用栈深度。"
        },
        {
          "name": "广度优先搜索",
          "cost": "邻接表 O(V+E) 时间，O(V) 辅助空间",
          "tradeoff": "适合无权最短路、按层遍历；入队时标记防止重复入队。"
        },
        {
          "name": "邻接矩阵上的遍历",
          "cost": "完整遍历 O(V²) 时间",
          "tradeoff": "每取一顶点要扫描整行；稠密图便于直接判定一条边是否存在。"
        }
      ],
      "exercise": {
        "title": "找最少经过的边",
        "prompt": "无向图边 A–B、A–C、B–D、D–E、C–E。从 A 到 E。",
        "steps": [
          "BFS 将 A 放入第 0 层，把 B、C 放入第 1 层。",
          "处理 B 时发现 D，处理 C 时发现 E；二者均进入第 2 层。",
          "记录 E 的父节点 C，回溯得到 A→C→E。DFS 若先走 B，可能先找到 3 条边的 A→B→D→E。"
        ]
      },
      "checks": [
        {
          "question": "图有权重时 BFS 首次到达仍最优吗？",
          "answer": "只有每一步代价相同时，最少边数才等价于最低权重；一般非负权图可用 Dijkstra。"
        },
        {
          "question": "从一个起点能访问所有顶点吗？",
          "answer": "只能访问该起点可达的顶点；遍历整张图要从未访问顶点继续。"
        }
      ]
    },
    "topological-sort": {
      "study": {
        "analogy": "装修工序对应顶点，尚未完工的前置任务数对应入度",
        "limit": "人员不足会推迟开工，图中只考虑依赖关系",
        "mistakes": [
          "只从一个入口开始？A、B 同指 C 时漏掉 B，所有零入度点都应排队",
          "剩余点都属于环？A 与 B 互指且 B 指向 C，C 也被阻塞，要另查环成员"
        ],
        "question": "没有依赖时顺序唯一吗？",
        "reason": "多于一个点就不唯一，因为任一点都可先取。",
        "modes": {
          "default": {
            "cost": "V 点 E 条有向边，统计和扣减入度各扫一遍边，时间 O(V+E)，队列与入度表额外 O(V)",
            "start": "A、B 都指向 C，C 入度 2",
            "turn": "先出 A，C 仍有一个前驱",
            "result": "再出 B 才轮到 C，得到 A B C",
            "meaning": "扣除前驱",
            "trigger": "5",
            "anchors": {
              "cpp.templateCode": "            if (--indegree[v] == 0) ready.push(v);",
              "python.templateCode": "            indegree[v] -= 1"
            }
          }
        }
      },
      "concept": "拓扑序要求每条有向边 u→v 都令 u 排在 v 前面。只有有向无环图有拓扑序。Kahn 算法每次从剩余图中取一个入度为 0 的点，再移除其出边。",
      "implementations": [
        {
          "name": "Kahn 入度法",
          "cost": "邻接表 O(V+E) 时间，额外 O(V)",
          "tradeoff": "便于看到当前可做任务；若取完前无零入度点，则存在环。"
        },
        {
          "name": "DFS 逆后序",
          "cost": "邻接表 O(V+E) 时间，额外 O(V)",
          "tradeoff": "完成后逆序；用正在访问和已完成状态的区别检测回边。"
        },
        {
          "name": "字典序最小的拓扑序",
          "cost": "最小堆 O(E+V log V) 时间",
          "tradeoff": "每次选编号最小的零入度点；比任意拓扑序多堆操作。"
        }
      ],
      "exercise": {
        "title": "给课程先修排序",
        "prompt": "先修边 A→C、B→C、C→D。按字母取当前可做项。",
        "steps": [
          "初始入度：A、B 为 0，C 为 2，D 为 1。先取 A，C 变为 1。",
          "取 B 后 C 的入度降为 0；取 C 后 D 的入度降为 0。",
          "得到 A,B,C,D。若第一步取 B，B,A,C,D 也是合法顺序。"
        ]
      },
      "checks": [
        {
          "question": "已有零入度点就能证明无环吗？",
          "answer": "不能。某个分量可先处理，另一个分量仍可能有环；必须确认输出了全部顶点。"
        },
        {
          "question": "若加入 D→B 会怎样？",
          "answer": "B→C→D→B 成环。取掉 A 后再无零入度点，输出数量少于 4。"
        }
      ]
    },
    "dijkstra": {
      "study": {
        "analogy": "地图的路口对应顶点，便签上的最短里程对应暂定距离",
        "limit": "路上可能领到返款，定型法要求每段代价非负",
        "mistakes": [
          "发现就定型？直达 8 和绕行 2 加 1 并存时应保留改成 3 的机会",
          "堆顶必然有效？同点先压 8 再压 3，旧 8 弹出时要跳过"
        ],
        "question": "零权边能走吗？",
        "reason": "能，路径代价不会降低，定型证明仍成立。",
        "modes": {
          "naive": {
            "cost": "V 点 E 条非负边，至多 V 轮各扫 V 点再遍历出边，时间 O(V²+E)，简单图为 O(V²)，距离与标记额外 O(V)",
            "start": "从 A 到 B 直达 8，经 C 两段为 2 和 1",
            "turn": "先定型 C，把 B 从 8 降到 3",
            "result": "B 定型为 3",
            "meaning": "线性选择白点",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "            if (!settled[v] && (u < 0 || dist[v] < dist[u])) u = v;",
              "python.templateCode": "        u = min((v for v in range(n) if not settled[v]), key=lambda v: dist[v], default=-1)"
            }
          },
          "heap": {
            "cost": "V 点 E 条非负边，堆保留至多 E 个旧条目，时间 O((V+E) log(E+1))，简单连通图可写 log V，额外空间 O(V+E)",
            "start": "从 A 出发，AB 权 8、AC 权 2、CB 权 1",
            "turn": "堆中 B 的 3 先于 8 弹出",
            "result": "跳过旧条目，B 保持 3",
            "meaning": "将改进值入堆",
            "trigger": "6",
            "anchors": {
              "cpp.templateCode": "            pending.emplace(candidate, v);",
              "python.templateCode": "                heappush(pending, (candidate, v))"
            }
          }
        }
      },
      "concept": "在所有边权非负时，每次挑当前暂定距离最小的未确定顶点并确认其距离，再用它的出边尝试缩短邻居距离。负权边可能让后来访问的路径推翻已确认距离。",
      "implementations": [
        {
          "name": "扫描未确认点",
          "cost": "邻接矩阵 O(V²) 时间、O(V²) 存图空间",
          "tradeoff": "实现直接；图稠密时通常足够。"
        },
        {
          "name": "最小堆＋邻接表",
          "cost": "重复入堆写法 O(V+E log(E+1)) 时间，堆最坏 O(E)",
          "tradeoff": "适合稀疏图；弹出时跳过已过期的旧距离。"
        },
        {
          "name": "Bellman–Ford",
          "cost": "O(VE) 时间",
          "tradeoff": "存在负边时可选，并能检测源点可达负环。"
        }
      ],
      "exercise": {
        "title": "绕路比直达更便宜",
        "prompt": "有向边 S→A 权 4、S→B 权 1、B→A 权 2、A→T 权 1、B→T 权 7。",
        "steps": [
          "确认 S，得到 A=4、B=1。下一步确认 B。",
          "经 B 把 A 更新为 3，把 T 更新为 8；接着确认 A=3。",
          "经 A 把 T 更新为 4，最后确认 T=4。回溯得到 S→B→A→T。"
        ]
      },
      "checks": [
        {
          "question": "堆中先后有 A=4、A=3，弹到 A=4 怎么办？",
          "answer": "与当前 dist[A]=3 对比，4 是过期条目，跳过。"
        },
        {
          "question": "某个点从源点不可达会怎样？",
          "answer": "它的距离一直保持无穷，不应参与基于该距离的松弛。"
        }
      ]
    },
    "bellman-ford-spfa": {
      "study": {
        "analogy": "汇兑站对应顶点，转账手续费对应可正可负的边权",
        "limit": "真实手续费常按比例变化，本例把每条边的费用固定相加",
        "mistakes": [
          "见负边就报环？单边费用 −2 无回程，应检查可达环能否持续降价",
          "全图负环都影响源点？孤立负自环不可达，松弛前要查源端距离"
        ],
        "question": "只剩源点也要判环吗？",
        "reason": "要，费用 −1 的自环每走一次都会降价。",
        "modes": {
          "bellman-ford": {
            "cost": "V 点 E 边，每轮扫描 E 条边，最多 V−1 轮再判环，最坏时间 O(VE)，距离表额外 O(V)",
            "start": "从 A 出发，先扫 BC 权 −2，再扫 AB 权 3",
            "turn": "首轮 B 得 3，C 尚不可达",
            "result": "次轮 C 得 1，额外检查无下降",
            "meaning": "判断全边松弛",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "            if (dist[u] == INF || dist[u] + w >= dist[v]) continue;",
              "python.templateCode": "            if dist[u] != inf and dist[u] + w < dist[v]:"
            }
          },
          "spfa": {
            "cost": "V 点 E 边，队列只处理可能传播改进的点，最坏仍需 O(VE) 时间，入队标记与路径边数额外 O(V)",
            "start": "A 到 B 费用 2，B 到 A 费用 −1",
            "turn": "弹 B 时回到 A 的候选为 1",
            "result": "未优于 0，队空，B 为 2",
            "meaning": "检查出边改进",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "            if (dist[u] + w >= dist[v]) continue;",
              "python.templateCode": "            if dist[u] + w >= dist[v]:"
            }
          }
        }
      },
      "concept": "Bellman–Ford 用出边的松弛反复传播距离。没有源点可达的负环时，有限最短路可以选成简单路径，所以最多需要 V−1 轮；之后若仍可从可达点严格改善，则存在源点可达负环。",
      "implementations": [
        {
          "name": "Bellman–Ford 扫描全部边",
          "cost": "O(VE) 时间，O(V) 辅助空间",
          "tradeoff": "规则简单且最坏界清晰；整轮无更新可提前结束。"
        },
        {
          "name": "SPFA 队列传播",
          "cost": "最坏仍为 O(VE)；队列和状态额外 O(V)",
          "tradeoff": "只扩展可能造成更新的顶点，不保证更快；检测负环需计更新路径包含的边数等可靠条件。"
        },
        {
          "name": "DAG 拓扑序松弛",
          "cost": "O(V+E) 时间",
          "tradeoff": "若图本身无环，顶点按拓扑序扫一次出边即可，边可以为负。"
        }
      ],
      "exercise": {
        "title": "从负边改善路径",
        "prompt": "边按 T 的上游优先反序排列：A→T(2)、B→A(−5)、S→A(4)、S→B(3)。从 S 出发。",
        "steps": [
          "初始只有 S=0。第 1 轮末 A=4、B=3，T 不可达。",
          "第 2 轮先由 A 把 T 改为 6，再由 B 把 A 改为 −2；第 3 轮由 A 把 T 改为 0。",
          "第 4 轮无更新，答案为 S→B→A→T，总权 3−5+2=0。"
        ]
      },
      "checks": [
        {
          "question": "第 V 轮发现更新，任何点都受负环影响吗？",
          "answer": "不一定。只有从源点能到该负环、且负环又能到达的目标，才可无限降低路径代价。"
        },
        {
          "question": "整轮无更新为什么可以停止？",
          "answer": "所有边都已检查且状态没变，下一轮检查相同状态也不会更新。"
        }
      ]
    },
    "floyd-warshall": {
      "study": {
        "analogy": "中转站对应允许经过的顶点，票价表一格对应一对站点的距离",
        "limit": "真实换乘受班次限制，矩阵里只需两段都可达",
        "mistakes": [
          "无车就填零？A 到 B 不通会变成免费直达，应记无穷",
          "负环让全表失效？孤立 C 自环为负不影响 A 到 B，须检查进出环的路径"
        ],
        "question": "零条边能回到自己吗？",
        "reason": "能，空路径给出费用 0 的初值。",
        "modes": {
          "default": {
            "cost": "V 个点逐一充当中转，每轮查 V² 对，时间 O(V³)，保存距离矩阵需 O(V²) 空间",
            "start": "AB=3，BC=2，AC=9",
            "turn": "开放 B 后 3+2 小于 9",
            "result": "无别的边，AC 最短为 5",
            "meaning": "经中转改善距离",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "                if (candidate < dist[i][j]) dist[i][j] = candidate;",
              "python.templateCode": "                    dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])"
            }
          }
        }
      },
      "concept": "Floyd–Warshall 维护每对顶点距离。处理顶点 k 时，比较保持原路径和经 k 中转两种选择。k 必须是最外层循环：一轮结束后，才允许把 k 加入所有点对可使用的中转集合。",
      "implementations": [
        {
          "name": "Floyd–Warshall",
          "cost": "O(V³) 时间，O(V²) 空间",
          "tradeoff": "中小规模、查询任意点对时方便；支持负边，负环需要另外标记影响范围。"
        },
        {
          "name": "对每个源点分别跑堆版 Dijkstra",
          "cost": "O(V×(V+E log(E+1))) 时间；若保留全部距离另需 O(V²) 空间",
          "tradeoff": "只适用于非负边，稀疏图或实际上只问几个源点时少做许多工作。"
        }
      ],
      "exercise": {
        "title": "允许新的中转点",
        "prompt": "有向边 A→B(2)、B→C(3)、A→C(9)，其余不同点对无边。",
        "steps": [
          "初始化 d[A][C]=9，d[A][B]=2，d[B][C]=3；对角线为 0，不可达为无穷。",
          "允许经 B 中转时，d[A][C]=min(9,2+3)=5。",
          "原图没有从 C 出发的边，C→A 仍不可达。"
        ]
      },
      "checks": [
        {
          "question": "为什么初始化 d[i][i]=0？",
          "answer": "从自己到自己有一条零条边、总代价为零的路径。"
        },
        {
          "question": "出现 d[k][k]<0 说明什么？",
          "answer": "存在经过 k 的负权闭合走法。能到 k 且可从 k 到目标的点对没有有限最短距离。"
        }
      ]
    },
    "minimum-spanning-tree": {
      "study": {
        "analogy": "铺线的村庄对应顶点，工程报价对应无向边权",
        "limit": "实际工程常铺备用环路，生成树只保留连通必需的边",
        "mistakes": [
          "总挑最轻就行？三角形三条边都选会成环，须跨越不同分量",
          "断网也能铺成一棵树？两座孤岛间无边只能返回森林，应同时报分量数"
        ],
        "question": "一个村庄要铺几条线？",
        "reason": "零条，因为单点已经连通。",
        "modes": {
          "prim": {
            "cost": "V 点 E 边，候选边各入出堆至多一次，含孤点时间 O(V+E log(E+1))，标记与堆额外 O(V+E)",
            "start": "AB=3、BC=1，从 A 启动",
            "turn": "走 AB 才能发现 BC",
            "result": "两条边都选，总重 4",
            "meaning": "加入跨界候选",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "            if (!seen[v]) pending.emplace(w, v);",
              "python.templateCode": "                heappush(pending, (w, v))"
            }
          },
          "kruskal": {
            "cost": "V 点 E 边，排序主导时间 O(V+E log(E+1))，代表元占 O(V)，复制边表还需 O(E)",
            "start": "AB=3、BC=1，三点各自独立",
            "turn": "先合并 B、C",
            "result": "再选 AB 得总重 4",
            "meaning": "连接不同集合",
            "trigger": "5",
            "anchors": {
              "cpp.templateCode": "        parent[b] = a;",
              "python.templateCode": "        parent[b] = a"
            }
          }
        }
      },
      "concept": "最小生成树在无向连通图中选 V−1 条边连接所有顶点，总代价最小。它优化的是整张网络的边权之和，通常不保留指定起点到各点的最短路。图不连通时只能求最小生成森林。",
      "implementations": [
        {
          "name": "Kruskal＋并查集",
          "cost": "O(V+E log(E+1)) 时间，O(V) 辅助空间（原地排序边时，不计排序额外空间）",
          "tradeoff": "按权排序，连接不同分量；有边列表、图较稀疏时直观。"
        },
        {
          "name": "Prim＋最小堆",
          "cost": "邻接表重复入堆 O(V+E log(E+1)) 时间",
          "tradeoff": "从一点扩张当前树，每次选跨越树内外的最小边；扫描版适合稠密矩阵 O(V²)。"
        }
      ],
      "exercise": {
        "title": "给四个站点铺最便宜的线",
        "prompt": "无向边 AB(1)、BC(2)、AC(2.5)、CD(4)、BD(6)。",
        "steps": [
          "Kruskal 先选 AB、BC，此时 A、B、C 已在同一分量。",
          "AC 权 2.5，但两端已相连，选它会成环，跳过。",
          "选 CD 连接 D。共 3 条边，总代价 7；树上 A 到 C 必经 B，代价 3；原图直接走 AC 只要 2.5，说明两个目标不同。"
        ]
      },
      "checks": [
        {
          "question": "若权重相同，最小生成树一定唯一吗？",
          "answer": "不一定。等权三角形的任意两条边都是最小生成树；等权也不意味着一定存在多解。"
        },
        {
          "question": "Kruskal 为什么可以跳过闭环的边？",
          "answer": "其两端已连通；留着它不会新连接分量，而且之前选入该连接路径的边都不比它重。"
        }
      ]
    }
  });
})(window.CSLab);
