(function (CSLab) {
  'use strict';
  Object.assign(CSLab.guidedLessons || (CSLab.guidedLessons = {}), {
    "dp-basics": {
      "study": {
        "analogy": "账本的页码对应状态，页上的合计对应子问题答案",
        "limit": "记账可以涂改历史，缓存只在同一组输入和依赖下有效",
        "mistakes": [
          "空楼梯有零种走法？那 W(2) 只剩一种，空走也要计 1",
          "遇到零就重算？F(0) 本来就等于零，应另设未计算标记"
        ],
        "question": "起点是障碍还能出发吗？",
        "reason": "不能，没有任何有限代价可向后传递。",
        "modes": {
          "memo": {
            "cost": "目标下标 n，缓存让每格只展开一次，常数次加法共 O(n)，缓存和递归栈 O(n)。对照的朴素调用树最坏 O(2ⁿ)",
            "start": "楼梯 W(0)=W(1)=1，求 W(5)",
            "turn": "W(3)=3，求 W(4) 时复用 W(2)=2",
            "result": "W(5)=5+3=8",
            "meaning": "复用已有答案，Python 由装饰器代查",
            "trigger": "5",
            "anchors": {
              "cpp.templateCode": "    if (memo[n] >= 0) return memo[n];  // 缓存命中时不再递归",
              "python.templateCode": "    @cache"
            }
          },
          "bottom-up": {
            "cost": "序列填至第 n 项，逐格相加需 O(n) 时间和表空间 O(n)。R 行 C 列网格每格读上、左，O(RC) 时间，画面全表 O(RC)，代码滚动列 O(C)",
            "start": "数列 F(0)=0、F(1)=1",
            "turn": "F(2)=1，F(3)=2",
            "result": "F(4)=3",
            "meaning": "从相邻两格递推",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "    for (int i = 2; i <= n; ++i) dp[i] = dp[i - 1] + dp[i - 2];",
              "python.templateCode": "        dp[i] = dp[i - 1] + dp[i - 2]"
            }
          }
        }
      },
      "concept": "先定义 f(n) 的含义，再问从哪些更小的问题得到它。以斐波那契为例，f(n) 是第 n 项，f(0)=0、f(1)=1；按最后两项得到 f(n)=f(n−1)+f(n−2)。同一子问题被多次用到，是缓存可以省工的原因。",
      "implementations": [
        {
          "name": "朴素递归",
          "cost": "最坏时间指数级；栈 O(n)",
          "tradeoff": "从递推式直接翻译，适合观察重复调用；n 稍大便不实用。"
        },
        {
          "name": "记忆化搜索",
          "cost": "时间、额外空间 O(n)",
          "tradeoff": "先查缓存，首次求得才写入；依赖较稀疏时可只计算实际访问的状态。"
        },
        {
          "name": "自底向上滚动",
          "cost": "时间 O(n)，额外空间 O(1)",
          "tradeoff": "从边界向前推；仅求数值时保留最近两项即可。"
        }
      ],
      "exercise": {
        "title": "追踪 f(5)",
        "prompt": "给定 f(0)=0、f(1)=1，按顺序算到 f(5)，并说出递归树里哪里重复。",
        "steps": [
          "递推得 f(2)=1、f(3)=2、f(4)=3、f(5)=5。",
          "直接展开 f(5)=f(4)+f(3)，而 f(4) 又需要 f(3)；返回缓存中的 f(3) 就可免去第二次展开。"
        ]
      },
      "checks": [
        {
          "question": "先写递推式还是先说状态含义？",
          "answer": "先说含义和边界，否则无法判断相加的是不是同一种子问题。"
        },
        {
          "question": "缓存结果为 0 能否表示尚未计算？",
          "answer": "不能。例如 f(0) 的合法结果为 0。用独立标记或键是否存在区分。"
        }
      ]
    },
    "linear-dp": {
      "study": {
        "analogy": "接力赛的交棒点对应状态，上一棒成绩对应可选前驱",
        "limit": "赛道只接一棒，表格可能要把很多前驱都比较一遍",
        "mistakes": [
          "相等也能接长？[2,2] 的严格上升长度为 1，应使用小于",
          "公共序列必须连续？AC 在 ABC 中隔开也成立，允许跳过 B"
        ],
        "question": "空串和任意串能配几项？",
        "reason": "零项，因为没有可配字符。",
        "modes": {
          "lis": {
            "cost": "n 个结尾各枚举更早的位置，至多 n(n−1)/2 对，时间 O(n²)，长度表额外 O(n)",
            "start": "[3,1,2] 各自能成长度 1",
            "turn": "只有 1 可接到 2 前",
            "result": "严格上升最长为 2",
            "meaning": "延长更小结尾",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "            if (a[j] < a[i]) dp[i] = std::max(dp[i], dp[j] + 1);",
              "python.templateCode": "                dp[i] = max(dp[i], dp[j] + 1)"
            }
          },
          "lcs": {
            "cost": "两串长 m 与 n，每对前缀只读相邻格，时间 O(mn)，完整表额外 O(mn)",
            "start": "AB 对 AC，空前缀为 0",
            "turn": "两个 A 配成 1，B 和 C 不能配",
            "result": "取上左最大得 1",
            "meaning": "末字符相等时接续左上格",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "            dp[i][j] = a[i - 1] == b[j - 1] ? dp[i - 1][j - 1] + 1 : std::max(dp[i - 1][j], dp[i][j - 1]);",
              "python.templateCode": "            dp[i][j] = dp[i - 1][j - 1] + 1 if x == y else max(dp[i - 1][j], dp[i][j - 1])"
            }
          },
          "triangle": {
            "cost": "n 行共 n(n+1)/2 格，逐格比较相邻孩子需 O(n²) 时间，演示全表 O(n²)，滚动行额外 O(n)",
            "start": "顶为 2，底行 3、4",
            "turn": "底行初值取原数，较小为 3",
            "result": "最小和为 5",
            "meaning": "向上合并路径",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "        for (int c = 0; c <= r; ++c) dp[c] = rows[r][c] + std::min(dp[c], dp[c + 1]);",
              "python.templateCode": "            dp[c] = x + min(dp[c], dp[c + 1])"
            }
          }
        }
      },
      "concept": "状态可按下标推进，但“线性”不等于只看前一项。以最长严格递增子序列为例，dp[i] 明确表示以 i 结尾的最优长度。最后一次选择是在某个 j<i 且 a[j]<a[i] 的状态后接上 a[i]。",
      "implementations": [
        {
          "name": "LIS 逐项枚举前驱",
          "cost": "O(n²) 时间，O(n) 空间",
          "tradeoff": "转移透明，加前驱下标即可恢复一条序列。"
        },
        {
          "name": "LIS 最小尾值表 + 二分",
          "cost": "O(n log n) 时间，O(n) 空间",
          "tradeoff": "对每种长度只维护最小可能尾值；表本身未必就是一条原数组子序列。"
        },
        {
          "name": "LCS 二维前缀 DP",
          "cost": "O(nm) 时间，整表 O(nm) 空间",
          "tradeoff": "比较两条序列时需两个前缀维度；只求长度时可压成两行。"
        }
      ],
      "exercise": {
        "title": "算出一个 LIS",
        "prompt": "序列 [3,1,2,5,4] 的最长严格递增子序列长度多少？给一条解。",
        "steps": [
          "从左向右计算 dp：3、1 均无合法前驱，所以 [1,1]；2 可接在 1 后，得到 2。",
          "5 和 4 都可以接在 2 后，最终 dp=[1,1,2,3,3]。答案是最大值 3，一条例子为 [1,2,4]。"
        ]
      },
      "checks": [
        {
          "question": "为什么答案不一定是 dp[n−1]？",
          "answer": "最优序列不一定以末尾元素结束，例如 [1,2,3,0]。"
        },
        {
          "question": "严格递增时两个相等元素能连续选吗？",
          "answer": "不能；转移条件是 <，最小尾值法则替换第一个 ≥ 当前值的位置。"
        }
      ]
    },
    "knapsack-dp": {
      "study": {
        "analogy": "行李箱的限重对应容量，物件带来的收益对应价值",
        "limit": "真实行李还占体积，这里只有一条容量约束",
        "mistakes": [
          "单件正序装？重 2 值 3 的一件在容量 4 会被算成 6，须逆序读旧层",
          "同组分开做两轮？同组两件各重 1 值 2 会误得 4，应在同一容量下择一"
        ],
        "question": "容量为零还有收益吗？",
        "reason": "正重量物品一件也放不下，允许空选时收益为 0。",
        "modes": {
          "01": {
            "cost": "n 件、容量 C，每件至多比较 C+1 次，时间 O(nC)，滚动数组额外 O(C)。倒序读取小容量时它尚未被本件更新，不能复用",
            "start": "一件重 2 值 3，容量 4，初值全零",
            "turn": "先更新容量 4，旧容量 2 仍为零",
            "result": "最多得 3",
            "meaning": "倒序使用上轮值",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "            for (int c = capacity; c >= weight; --c) dp[c] = std::max(dp[c], dp[c - weight] + value);",
              "python.templateCode": "        order = range(weight, capacity + 1) if complete else range(capacity, weight - 1, -1)"
            }
          },
          "complete": {
            "cost": "n 种正重物品、容量 C，扫描 n 行各 C+1 格，时间 O(nC)，滚动空间 O(C)。正序读到同轮较小格，允许再取",
            "start": "重 2 值 3 可重复，容量 4，初值全零",
            "turn": "容量 2 先得 3",
            "result": "容量 4 再加 3 得 6",
            "meaning": "正序复用本轮值",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "            for (int c = weight; c <= capacity; ++c) dp[c] = std::max(dp[c], dp[c - weight] + value);",
              "python.templateCode": "        order = range(weight, capacity + 1) if complete else range(capacity, weight - 1, -1)"
            }
          },
          "bounded": {
            "cost": "n 种库存上限 K，二进制拆出 O(n log(K+1)) 包，每包倒扫容量 C，时间 O(nC log(K+1))，滚动表空间 O(C)，另存拆包表",
            "start": "重 1 值 2 限三件，容量 4",
            "turn": "拆成一件包与两件包",
            "result": "最多装三件得 6",
            "meaning": "按剩余量拆包",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "            int take = static_cast<int>(std::min<long long>(power, remaining));",
              "python.templateCode": "            take = min(power, remaining)"
            }
          },
          "group": {
            "cost": "n 件分组，容量 C，每组倒扫，每格比较组内全部选项，合计时间 O(nC)，额外 O(C)，读小格时尚未选本组",
            "start": "容量 2，同组两件均重 1，价值 3 和 4",
            "turn": "两件都从上一组的 0 转移",
            "result": "只能选一件，最优 4",
            "meaning": "同容量择一",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "                if (weight <= c) dp[c] = std::max(dp[c], dp[c - weight] + value);",
              "python.templateCode": "                    dp[c] = max(dp[c], dp[c - weight] + value)"
            }
          },
          "dependency": {
            "cost": "n 个节点、容量 C，每条父子边枚举容量及分给子树的份额，时间 O(nC²)，存状态 O(nC)，递归栈最坏 O(n)",
            "start": "容量 2，父重 2 值 1，子重 1 值 8",
            "turn": "子虽能单放却不能离开父节点",
            "result": "父子总重 3 超限，只取父得 1",
            "meaning": "合并可达子树",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "                    if (dp[c - k] >= 0 && child[k] >= 0) merged[c] = std::max(merged[c], dp[c - k] + child[k]);",
              "python.templateCode": "                        merged[c] = max(merged[c], dp[c - k] + child[k])"
            }
          }
        }
      },
      "concept": "0/1 背包把选择拆成第 i 件和容量 c。dp[i][c] 表示只用前 i 件且总重不超过 c 的最大价值；比较跳过与选择（后者从上一行 c−w 转移）。压缩成一行后，循环方向决定读取的是旧行还是本行。",
      "implementations": [
        {
          "name": "0/1 二维表",
          "cost": "时间、空间 O(nC)",
          "tradeoff": "行语义明显，可回溯；适合先理解转移。"
        },
        {
          "name": "0/1 一维逆序",
          "cost": "时间 O(nC)，空间 O(C)",
          "tradeoff": "c 从 C 下降，读取尚未覆盖的较小容量；每件最多一次。"
        },
        {
          "name": "完全背包一维正序",
          "cost": "时间 O(nC)，空间 O(C)",
          "tradeoff": "允许反复取同种物品；前提是重量为正，且每种可选不限次。"
        }
      ],
      "exercise": {
        "title": "同一件物品为何可能被取两次",
        "prompt": "容量 4，只有物品 (重量 2，价值 3)。分别做 0/1 和完全背包。",
        "steps": [
          "0/1 从 c=4 开始，读的是旧 dp[2]=0，所以 dp[4]=3。随后更新 dp[2]=3；该轮不再碰 dp[4]。",
          "完全背包先更新 dp[2]=3，再在 c=4 读这个新值，得到 dp[4]=6。"
        ]
      },
      "checks": [
        {
          "question": "能把“不超过”版本的全零初始化照搬给“必须装满”吗？",
          "answer": "不能；必须装满时容量 0 可达，其他容量初始需要标为不可达。"
        },
        {
          "question": "有分组约束时能直接把组内每件按 0/1 各更新一轮吗？",
          "answer": "不能，这会允许同组多件；同组候选应从上一组状态转移。"
        }
      ]
    },
    "interval-dp": {
      "study": {
        "analogy": "装订书页对应合并相邻段，搬动的总页数对应单次费用",
        "limit": "装订可以一次钉完，本题每次只能合两段",
        "mistakes": [
          "不相邻也能合？[1,9,1] 两端不能先合，只能先付 10",
          "单堆初值设成重量？[4] 不需搬动，初值应是 0"
        ],
        "question": "两堆有几个断点？",
        "reason": "只有中间一个，左右都必须非空。",
        "modes": {
          "default": {
            "cost": "n 堆形成 O(n²) 个区间，各试 O(n) 个断点，前缀和使取重为常数，时间 O(n³)，额外 O(n²)",
            "start": "[1,2,3] 单堆费 0",
            "turn": "左两堆先合花 3，右两堆先合花 5",
            "result": "再付总重 6，最少 9",
            "meaning": "按断点取最小",
            "trigger": "5",
            "anchors": {
              "cpp.templateCode": "                dp[l][r] = std::min(dp[l][r], cost);",
              "python.templateCode": "            dp[left][right] = weight + min("
            }
          }
        }
      },
      "concept": "相邻石子合并的最后一步必把区间分成 [l,k] 和 [k+1,r]。先分别拿到两段最小代价，再加合并这一整段的重量。用前缀和求区间重量，按长度从短到长填表。",
      "implementations": [
        {
          "name": "相邻合并：区间表",
          "cost": "O(n³) 时间，O(n²) 空间",
          "tradeoff": "每个区间枚举最后分割点；必须保留原来的相邻限制。"
        },
        {
          "name": "相邻合并：自顶向下记忆化",
          "cost": "最坏 O(n³) 时间，O(n²) 缓存",
          "tradeoff": "递归贴近定义，但有调用栈，查询整段时通常会涉及大量区间。"
        },
        {
          "name": "不限相邻：小根堆",
          "cost": "O(n log n) 时间",
          "tradeoff": "每次取最轻两堆适用于允许任意两堆合并的版本；不是原题替换方案。"
        }
      ],
      "exercise": {
        "title": "三堆石子",
        "prompt": "相邻三堆 [1,10,2]，求最省代价，并对比不限相邻的结果。",
        "steps": [
          "先合 1 和 10：两步代价 11+13=24；先合 10 和 2：两步代价 12+13=25。",
          "相邻约束下选 24。若不要求相邻，可以先合 1 和 2，总代价变为 3+13=16。"
        ]
      },
      "checks": [
        {
          "question": "单堆的合并代价是多少？",
          "answer": "0。一次合并也没有。"
        },
        {
          "question": "为什么按左端点任意扫可能错？",
          "answer": "父区间要读取两个更短区间；应保证依赖先处理完。"
        }
      ]
    },
    "tree-dp": {
      "study": {
        "analogy": "树形座位表上的人对应节点，不能同席的直属关系对应边",
        "limit": "隔代不受限制，实际人际冲突未必形成树",
        "mistakes": [
          "只留孩子的最大值？父子两点会一起入选，应分选与不选",
          "根必须选？根带两叶时只选叶能得 2，应比较根的两态"
        ],
        "question": "孤立根能选吗？",
        "reason": "能，它没有相邻冲突，选它得 1。",
        "modes": {
          "default": {
            "cost": "n 个节点每条树边传回两个值一次，时间 O(n)，表与最深递归栈 O(n)",
            "start": "根 0 连叶 1、2",
            "turn": "选根得 1，不选可收两叶",
            "result": "最大独立集大小 2",
            "meaning": "不取父节点时择优",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "            skip += std::max(child_skip, child_take);",
              "python.templateCode": "            skip += max(child_skip, child_take)"
            }
          }
        }
      },
      "concept": "把无向树选根，父子关系产生自然的依赖顺序。以树上最大独立集为例，每个结点保留选与不选两个状态：选父时不能选孩子；不选父时每个孩子可独立择优。答案在根的两个状态中取较大值。",
      "implementations": [
        {
          "name": "递归后序",
          "cost": "O(n) 时间，O(n) 状态，调用深度 O(h)",
          "tradeoff": "写法贴近转移；链状大树可能栈溢出。"
        },
        {
          "name": "构造父数组 + 反向遍历",
          "cost": "O(n) 时间、空间",
          "tradeoff": "先存父先于孩子的序列，再倒着合并，避开深递归。"
        }
      ],
      "exercise": {
        "title": "三个结点的取舍",
        "prompt": "根 R 有两个叶子 A、B，每个结点价值均为 1，相邻不能同时选。",
        "steps": [
          "每个叶子都有 skip=0、take=1，因为它没有孩子。",
          "R 被选时得 1+0+0=1；R 不选得 max(0,1)+max(0,1)=2。答案为选 A、B。"
        ]
      },
      "checks": [
        {
          "question": "为什么不选根时各孩子能独立取最优？",
          "answer": "树中不同孩子的子树没有横边，约束不会跨子树互相干扰。"
        },
        {
          "question": "随便选一个根会改变这里的最终答案吗？",
          "answer": "不会；根改变状态计算顺序，原无向树的可行集合没有改变。"
        }
      ]
    },
    "bitmask-dp": {
      "study": {
        "analogy": "旅行护照上的印章集合对应掩码，眼下落脚处对应末点",
        "limit": "现实中能重复观光，本题回程前每城只到一次",
        "mistakes": [
          "只存到过哪里？AB 与 BA 末点不同，续程费用也可能不同，须保留末点",
          "盖齐章就结束？A 到 B 单向可行仍回不来，必须验回边"
        ],
        "question": "只有一城费用多少？",
        "reason": "零，起点本身就已覆盖全集。",
        "modes": {
          "default": {
            "cost": "n 城对应 2ⁿ 个子集，每个末点试 n 个去处，时间 O(n²·2ⁿ)，额外 O(n·2ⁿ)",
            "start": "A 与 B 双向费用都为 3，从 A 起费用 0",
            "turn": "访问 B 时掩码 11，费用 3",
            "result": "回到 A 合计 6",
            "meaning": "初始化起点集合",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "    dp[origin][start] = 0;",
              "python.templateCode": "    dp[origin][start] = 0"
            }
          }
        }
      },
      "concept": "掩码记已访问城市集合，还要记当前末尾城市。dp[mask][u] 表示从固定起点出发，访问且只访问 mask 内城市并停在 u 的最小费用。下一步添加未访问城市；所有城市访问后仍需检查能否返回起点。",
      "implementations": [
        {
          "name": "枚举排列",
          "cost": "O((n−1)!·n) 时间",
          "tradeoff": "适合极小数据或校验另一实现；不同路径不会复用已算子问题。"
        },
        {
          "name": "Held–Karp 状压 DP",
          "cost": "O(n²·2ⁿ) 时间，O(n·2ⁿ) 空间",
          "tradeoff": "合并同一集合、同一末尾的历史；城市多时数组仍会迅速变大。"
        }
      ],
      "exercise": {
        "title": "三城巡回",
        "prompt": "有向费用 A→B=2、A→C=5、B→C=2、C→B=3、B→A=6、C→A=4。求从 A 出发的最便宜闭环。",
        "steps": [
          "基态 dp[{A}][A]=0。A→B→C 到达全集且末尾 C，代价 4；A→C→B 末尾 B，代价 8。",
          "各加回程：末尾 C 的闭环 4+4=8，末尾 B 的闭环 8+6=14。最小为 8。"
        ]
      },
      "checks": [
        {
          "question": "只记录 mask 有什么问题？",
          "answer": "相同已访问集合可能停在不同城市，后续边的费用取决于末尾。"
        },
        {
          "question": "没有回到起点的边怎么办？",
          "answer": "这个末尾状态不能用于闭环；全部合法末尾都没有回程时无解。"
        }
      ]
    },
    "digit-dp": {
      "study": {
        "analogy": "拨号盘的位置对应数位，号码前缀对应已作出的选择",
        "limit": "号码中的开头零有意义，整数左边补的零不算实际数位",
        "mistakes": [
          "补零也禁用？上界 20 时会漏掉 1 到 9，须保留尚未开始的状态",
          "所有位置都能填 9？上界 23 已填 2 后最多填 3，须传递上限"
        ],
        "question": "上界 0 有几种？",
        "reason": "零种，因为只数正整数。",
        "modes": {
          "default": {
            "cost": "d 位十进制数，位置和两个布尔标记限定 O(d) 个状态，每态试至多 10 个数字，时间 O(10d)，缓存及栈 O(d)",
            "start": "上界 12，从空前缀开始",
            "turn": "一位数有 9 个，10 含零被排除",
            "result": "再计 11、12，共 11 个",
            "meaning": "复用无上限状态",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "        if (!limit && memo[pos][lead] != -1) return memo[pos][lead];",
              "python.templateCode": "            return memo[key]"
            }
          }
        }
      },
      "concept": "沿十进制从高位到低位决定数字，状态区分是否仍贴上界，以及是否已经出现第一个非零位。贴界决定当前可选最大值；started 用来分清补位的 0 与真正的数位 0。演示统计 1 到 N 中实际数位不含 0 的整数。",
      "implementations": [
        {
          "name": "逐数检查",
          "cost": "O(N·D) 时间",
          "tradeoff": "N 很小时简单直观，适合验算；D 为数位数。"
        },
        {
          "name": "记忆化数位 DP",
          "cost": "时间 O(10D)，空间 O(D)",
          "tradeoff": "本题只有 pos、tight、started，状态数为常数倍 D；更复杂限制需加入额外状态。"
        },
        {
          "name": "按位计贡献",
          "cost": "O(10D) 时间",
          "tradeoff": "无相邻限制时，可用每个位置的合法后缀数量直接计数；加入复杂规则后通用性较低。"
        }
      ],
      "exercise": {
        "title": "计数 1 至 105",
        "prompt": "多少个正整数的实际十进制表示里没有 0？",
        "steps": [
          "1 到 9 有 9 个；两位数每位可独立取 1—9，有 9×9=81 个。",
          "100 到 105 的十位都为 0，全部排除。总计 9+81=90。"
        ]
      },
      "checks": [
        {
          "question": "用 007 表示 7，是否因为有两个 0 而被排除？",
          "answer": "不排除，两个 0 都是补位；started 为真后遇见 0 才不合法。"
        },
        {
          "question": "扫描到最后一位且 started 仍为假，这条路径算几个？",
          "answer": "0 个；它代表数值 0，而原题只统计正整数。"
        }
      ]
    },
    "kmp": {
      "study": {
        "analogy": "拼花样板对应模式串，已拼对的长度对应匹配指针",
        "limit": "实体样板可任意滑动，回退长度必须同时是前缀和后缀",
        "mistakes": [
          "命中就归零？aaa 中 aa 可从 0、1 开始，应保留长度 1",
          "失配就跳过该字？aab 找 ab 会丢掉第二个 a，应在原处重比"
        ],
        "question": "模式比正文长还能匹配吗？",
        "reason": "不能，没有足够的连续位置。",
        "modes": {
          "default": {
            "cost": "正文 n、模式 m，回退总量不超过已增长的匹配长度，时间 O(n+m)，前缀表额外 O(m)，另计输出",
            "start": "aaa 匹配 aa，前缀表 [0,1]",
            "turn": "首处命中后保留长度 1",
            "result": "匹配起点为 0、1",
            "meaning": "正文失配时退回边界",
            "trigger": "7",
            "anchors": {
              "cpp.templateCode": "        while (j > 0 && text[i] != pattern[j]) j = pi[j - 1];",
              "python.templateCode": "        while j > 0 and char != pattern[j]:"
            }
          }
        }
      },
      "concept": "pi[i] 是模式串前缀 P[0..i] 的最长相等真前缀与后缀长度。若已有 j 个字符匹配而当前字符不等，已匹配后缀中仍可充当新前缀的最长候选就是 pi[j−1]。只回退模式下标，文本位置不往回走。",
      "implementations": [
        {
          "name": "朴素滑动比对",
          "cost": "最坏 O(nm)，额外空间 O(1)",
          "tradeoff": "直观、模式短时可用；重复前缀多时反复看同一段文本。"
        },
        {
          "name": "KMP 前缀表",
          "cost": "O(n+m) 时间，O(m) 额外空间",
          "tradeoff": "重复比较由前缀表复用，支持逐字符读入文本。"
        }
      ],
      "exercise": {
        "title": "重复前缀时回到哪里",
        "prompt": "用 0 起始下标，P=ABAB，T=ABACABABAB，找所有匹配。",
        "steps": [
          "P 的 pi 为 [0,0,1,2]。读到 T[3]=C 前已匹配 ABA，失配时 j 从 3 回到 pi[2]=1，再回到 0。",
          "第一个完整匹配从 T[4] 开始，结束时把 j 回到 pi[3]=2；继续可识别从 T[6] 开始的重叠匹配。答案为 4、6。"
        ]
      },
      "checks": [
        {
          "question": "匹配成功后把 j 直接置 0 有什么代价？",
          "answer": "会漏掉重叠匹配，例如在 ABABAB 中搜 ABAB。"
        },
        {
          "question": "pi 里允许把整个当前前缀当作答案吗？",
          "answer": "不允许；必须是真前缀，否则失配回退不能缩短已匹配长度。"
        }
      ]
    },
    "string-hash": {
      "study": {
        "analogy": "快递单的校验号对应指纹，包裹内容对应子串",
        "limit": "号码偶尔碰巧一致，有限余数不能唯一标识任意长字符串",
        "mistakes": [
          "前缀直接相减？ab 取 b 时前缀 a 已左移一位，需先乘进制",
          "同余就相同？模 5 时 1 与 6 都余 1，严格判等应回看字符"
        ],
        "question": "单字符区间长度是多少？",
        "reason": "闭区间两端相同仍含一个字符。",
        "modes": {
          "default": {
            "cost": "n 个字符各做两组定长乘加，预处理时间与额外空间 O(n)，区间取值 O(1)，逐字确认长度 m 则 O(m)",
            "start": "abab 比较 [0,1] 和 [2,3]",
            "turn": "两段长 2，后一段扣掉左前缀乘进制平方",
            "result": "两份指纹相符，逐字确认都是 ab",
            "meaning": "追加字符形成前缀",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "                prefix[k][j] = (prefix[k - 1][j] * base + code) % mods[j];",
              "python.templateCode": "                self.prefix[j].append((self.prefix[j][-1] * self.base + code) % mod)"
            }
          }
        }
      },
      "concept": "把每个字符映为数，用同一个底数和模数形成前缀滚动哈希。半开区间 [l,r) 的哈希是 (H[r]−H[l]·B^(r−l)) mod M；乘幂用于对齐位权。比较时先看长度，哈希相等只能说明可能相等。",
      "implementations": [
        {
          "name": "直接逐字符比较",
          "cost": "单次最坏 O(L)，预处理 O(1)",
          "tradeoff": "无碰撞；比较次数少时容易实现。"
        },
        {
          "name": "单模前缀哈希",
          "cost": "O(n) 预处理、空间；每次 O(1)",
          "tradeoff": "适合多次等长子串比较，但有碰撞。"
        },
        {
          "name": "双哈希或相等后逐字符核验",
          "cost": "双哈希查询 O(1)；核验最坏 O(L)",
          "tradeoff": "双哈希降低碰撞概率；必须绝对正确时仍应做精确核验。"
        }
      ],
      "exercise": {
        "title": "比较两个 ABA",
        "prompt": "a→1、b→2，底数 10、模 97。对 ababa 比较 [0,3) 和 [2,5)。",
        "steps": [
          "前缀 H=[0,1,12,24,48,93]。第一段哈希 H[3]=24。",
          "第二段 H[5]−H[2]·10³ ≡ 93−12·30 ≡ 24 (mod 97)，与第一段一致；两段实际都为 aba。"
        ]
      },
      "checks": [
        {
          "question": "能直接用 H[r]−H[l] 吗？",
          "answer": "不能；H[l] 在 H[r] 中被后续字符左移了 r−l 位，必须乘对应幂。"
        },
        {
          "question": "相同哈希就能宣布两个串一样吗？",
          "answer": "不能。例中小模数尤其容易碰撞。还需核验字符以得到确定结论。"
        }
      ]
    },
    "manacher": {
      "study": {
        "analogy": "镜轴对应中心，两侧还能对上的距离对应半径",
        "limit": "真实镜面自动对称，超过已知右端的字符必须重新比较",
        "mistakes": [
          "只看字符中心？abba 最长长度 4，须考虑两字符之间",
          "镜像半径全照搬？已知右界只剩一格时最多先借一格，外侧要验"
        ],
        "question": "单字是不是回文？",
        "reason": "是，中心以外没有不相等的字符。",
        "modes": {
          "default": {
            "cost": "n 字符插分隔符后长 2n+1，越界扩展只推动右界向前，时间 O(n)，半径表额外 O(n)",
            "start": "babad 从左查，初始半径 0",
            "turn": "bab 与 aba 都长 3",
            "result": "左优先取起点 0，右优先取 1",
            "meaning": "处理最佳中心及并列",
            "trigger": "6",
            "anchors": {
              "cpp.templateCode": "        if (p[i] > p[best] || (rightmost && p[i] == p[best])) best = i;",
              "python.templateCode": "        if p[i] > p[best] or (rightmost and p[i] == p[best]):"
            }
          }
        }
      },
      "concept": "对每个中心求最长回文半径。维护当前覆盖到最右的回文区间；新中心在区间内时，先借关于旧中心的镜像结果，再将初始半径限制在右边界内，超出部分要真正比较。奇、偶回文可分两套半径，或插分隔符统一处理。",
      "implementations": [
        {
          "name": "按中心扩展",
          "cost": "最坏 O(n²) 时间，额外空间 O(1)",
          "tradeoff": "实现简单；大量相同字符时重复扩展多。"
        },
        {
          "name": "Manacher",
          "cost": "O(n) 时间、O(n) 空间",
          "tradeoff": "复用镜像半径省比较；半径定义、分隔符和下标换算要保持一致。"
        }
      ],
      "exercise": {
        "title": "观察偶回文中心",
        "prompt": "s=abbae，找最长回文，并说明为什么只检查单个字符中心会漏。",
        "steps": [
          "b 与 b 的间隙向两侧比较，内层 b=b，外层 a=a；得到 abba。",
          "再往外时超出左边界，停止。abba 长 4，字符中心只能找到奇长度，必须检查间隙或使用分隔符。"
        ]
      },
      "checks": [
        {
          "question": "镜像半径超过已知右边界时能直接复制吗？",
          "answer": "不能；边界内有对称保证，边界外必须继续比较。"
        },
        {
          "question": "遇到 abc 这类无重复字符的串，最长回文长度是多少？",
          "answer": "1；每个单独字符都构成回文。"
        }
      ]
    },
    "lca": {
      "study": {
        "analogy": "家谱中的人对应节点，跨代索引卡对应倍增祖先",
        "limit": "家谱可能有双亲，本例每个非根节点只有一个父节点",
        "mistakes": [
          "先同时上跳？祖孙深度不同会错过祖先，须先对齐",
          "祖先相等也跳？兄弟会一起越过分岔，双跳只去不同祖先"
        ],
        "question": "同一点查询得到谁？",
        "reason": "它自己，因为自己也算祖先。",
        "modes": {
          "default": {
            "cost": "n 点各存 O(log n) 级祖先，预处理时间和额外空间 O(n log n)，一次查询自高向低 O(log n)",
            "start": "根 0 下是 1，1 下有 3 和 4",
            "turn": "3、4 同深，父节点均为 1",
            "result": "最近公共祖先为 1",
            "meaning": "合并两次半程跳跃",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "            for (int u = 0; u < n; ++u) up[u][k] = up[up[u][k - 1]][k - 1];",
              "python.templateCode": "                self.up[u][k] = self.up[self.up[u][k - 1]][k - 1]"
            }
          }
        }
      },
      "concept": "在有根树中，节点自己也算自己的祖先。LCA 是共同祖先中深度最大的那个。倍增预先记录 up[u][k]＝u 往上走 2^k 步到的祖先；先抬齐深度，再按高位到低位同时抬升两点，最终取共同父节点。",
      "implementations": [
        {
          "name": "逐个爬父节点",
          "cost": "O(n) 预处理；单次 O(h)",
          "tradeoff": "少量查询或树浅时最简单；链状树查询可能线性。"
        },
        {
          "name": "倍增表",
          "cost": "O(n log n) 预处理和空间；查询 O(log n)",
          "tradeoff": "适合大量在线查询，也可查询第 k 级祖先；建表必须固定根。"
        },
        {
          "name": "欧拉序 + 稀疏表 RMQ",
          "cost": "O(n log n) 预处理和空间；查询 O(1)",
          "tradeoff": "静态树查询很多时可用；取两点首次出现之间深度最小者。"
        }
      ],
      "exercise": {
        "title": "先抬深的那个",
        "prompt": "根为 1，边 1—2、1—3、2—4、2—5、4—6。找 LCA(6,5) 和 LCA(6,4)。",
        "steps": [
          "6 比 5 深一层，先抬成 4；4、5 的父节点都是 2，最近公共祖先是 2。",
          "6 比 4 也深一层，抬升即相等，所以 LCA(6,4)=4；不需额外回退一层。"
        ]
      },
      "checks": [
        {
          "question": "如果两个节点相同，LCA 是谁？",
          "answer": "就是该节点。"
        },
        {
          "question": "能用同一张倍增表直接回答换根后的查询吗？",
          "answer": "不能直接沿旧表跑标准查询；通常按新根重建，或用基于旧根三次查询的换根公式。"
        }
      ]
    },
    "scc": {
      "study": {
        "analogy": "单行街口对应顶点，能互相绕回的街区对应分量",
        "limit": "城市街区按地段划分，强连通只看双向可达性",
        "mistakes": [
          "有路就同组？A 单向到 B 不能返回，应分两组",
          "已出栈邻点也降低编号？B 已单独成组后 A 指向 B 不能合并，须先验在栈"
        ],
        "question": "没有自环的孤点属于哪组？",
        "reason": "它独成一组，零步可达自身。",
        "modes": {
          "default": {
            "cost": "V 点 E 边，每点一次入栈出栈，每边一次分类，时间 O(V+E)，双栈与编号额外 O(V)",
            "start": "A 与 B 互通，B 单向连 C",
            "turn": "C 先独立出栈，B 可回到 A",
            "result": "得到 {A,B} 与 {C} 两组",
            "meaning": "沿在栈边更新",
            "trigger": "5",
            "anchors": {
              "cpp.templateCode": "                low[u] = std::min(low[u], dfn[v]);",
              "python.templateCode": "                low[u] = min(low[u], dfn[v])"
            }
          }
        }
      },
      "concept": "有向图中两个顶点若能彼此到达，就属于同一个强连通分量。Tarjan 的 dfn 为访问顺序，low 记录沿 DFS 子树与指向当前栈的边能联系到的最早访问点。只有仍在栈上的顶点才用 dfn 更新回边；dfn[u]=low[u] 表示可弹出以 u 为根的一个分量。",
      "implementations": [
        {
          "name": "对每个顶点做可达性搜索",
          "cost": "O(V(V+E)) 时间",
          "tradeoff": "容易按‘互达’定义验算小图；大图重复搜索过多。"
        },
        {
          "name": "Tarjan 一次 DFS",
          "cost": "O(V+E) 时间，O(V) 辅助空间",
          "tradeoff": "不需反图，需区分 DFS 调用栈和未归属 SCC 的栈。"
        },
        {
          "name": "Kosaraju 两次 DFS",
          "cost": "O(V+E) 时间；反图 O(V+E) 空间",
          "tradeoff": "按结束顺序再遍历反图；理解较直观。"
        }
      ],
      "exercise": {
        "title": "单向边把两个环连起来",
        "prompt": "边为 A→B、B→A、B→C、C→D、D→C。列出 SCC 和缩点边。",
        "steps": [
          "A 与 B 互达，C 与 D 互达；从 A/B 能去 C/D，但没有路返回。",
          "得到 {A,B}、{C,D} 两个分量，缩点后只有 {A,B}→{C,D}。"
        ]
      },
      "checks": [
        {
          "question": "有向边 u→v 且 v 已出栈，能让 low[u] 变小吗？",
          "answer": "不能以此更新；v 已归属一个结束的分量。"
        },
        {
          "question": "缩点图还能有有向环吗？",
          "answer": "不能。若多个缩点构成有向环，它们将互相可达，原本应合为一个分量。"
        }
      ]
    },
    "bipartite-matching": {
      "study": {
        "analogy": "学生对应左点，实习岗对应右点，可投递关系对应边",
        "limit": "实际岗位可招多人，本例每个岗位只有一个名额",
        "mistakes": [
          "有人占就跳过？甲可选两岗而乙只选首岗时，改派甲可配满两人",
          "所有轮共享访问标记？第二轮会错过换岗机会，每次找增广路要清空"
        ],
        "question": "右侧没有岗位怎么办？",
        "reason": "没有边能组成一对，最大匹配为零。",
        "modes": {
          "default": {
            "cost": "L 个左点、R 个右点、E 条边，每轮最多扫 E 条边，时间 O(L(E+R)) 含清标记，匹配表和递归栈额外 O(L+R)",
            "start": "甲可去 1、2，乙只能去 1，初始为空",
            "turn": "甲先占 1，乙尝试时甲改去 2",
            "result": "两岗都有人，最大匹配为 2",
            "meaning": "沿增广路改派",
            "trigger": "8",
            "anchors": {
              "cpp.templateCode": "                mate[v] = u;",
              "python.templateCode": "                mate[v] = u"
            }
          }
        }
      },
      "concept": "二分图的匹配要求一个顶点最多参与一条匹配边；选第一条可行边只是局部决定。增广路从未匹配左点出发，在非匹配边与匹配边之间交替，到达未匹配右点后翻转整条路径，匹配数恰好加 1。",
      "implementations": [
        {
          "name": "DFS 增广（Kuhn）",
          "cost": "邻接表最坏 O(V左·E) 时间",
          "tradeoff": "实现短，便于观察改派；每次从左点出发要清空本轮访问标记。"
        },
        {
          "name": "Hopcroft–Karp",
          "cost": "O(E√V) 时间",
          "tradeoff": "BFS 找最短增广路层次，同轮处理多条增广路；大图更有优势。"
        },
        {
          "name": "最大流建模",
          "cost": "随流算法而变",
          "tradeoff": "源到左、左右边、右到汇均设单位容量，可复用流模型扩展约束。"
        }
      ],
      "exercise": {
        "title": "把先占的位置让出来",
        "prompt": "左右点各两个。L1 可选 R1 或 R2，L2 只能选 R1。若 L1 已匹配 R1，怎么让两人都匹配？",
        "steps": [
          "从 L2 沿未匹配边走到 R1，再沿已匹配边回到 L1。",
          "从 L1 沿未匹配边到空闲 R2，翻转这条增广路；结果 L2–R1、L1–R2，大小为 2。"
        ]
      },
      "checks": [
        {
          "question": "贪心为每个左点挑第一个空闲右点一定最大吗？",
          "answer": "不一定。例题中不给 L1 改派就只能得到 1 对。"
        },
        {
          "question": "为什么翻转后匹配数加一？",
          "answer": "路径以两条未匹配端连接空闲顶点，路径上非匹配边比已匹配边多一条；中间点仍只连一条匹配边。"
        }
      ]
    }
  });
})(window.CSLab);
